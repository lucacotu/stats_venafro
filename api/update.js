'use strict';
/*
 * Funzione serverless (Vercel) che aggiorna le statistiche.
 * Viene invocata dal Cron di Vercel (vedi vercel.json). Gira in regione EU
 * (Francoforte), quindi la richiesta all'API FIP parte da un IP europeo e NON
 * viene bloccata come invece accade dai runner USA di GitHub.
 *
 * Passi:
 *   1) buildData() fa login FIP + scarica le statistiche (riusa fetch-stats.js);
 *   2) scrive/aggiorna data.json nel repo GitHub via API Contents;
 *   3) GitHub Pages ripubblica il sito con i dati nuovi.
 *
 * Variabili d'ambiente (impostate su Vercel, mai nel codice):
 *   FIP_EMAIL, FIP_PASSWORD   credenziali account FIP Gold
 *   GH_TOKEN                  token GitHub con permesso "Contents: Read and write" sul repo
 *   GH_REPO                   "lucacotu/stats_venafro"
 *   GH_BRANCH                 ramo (default: main)
 *   GH_PATH                   percorso del file (default: data.json)
 *   CRON_SECRET               segreto che protegge l'endpoint (lo invia Vercel col Cron)
 */
const { buildData } = require('../fetch-stats.js');

async function commitDataJson(contentStr) {
  const token = process.env.GH_TOKEN;
  const repo = process.env.GH_REPO;
  const branch = process.env.GH_BRANCH || 'main';
  const path = process.env.GH_PATH || 'data.json';
  if (!token || !repo) throw new Error('Mancano GH_TOKEN / GH_REPO.');

  const base = `https://api.github.com/repos/${repo}/contents/${path.split('/').map(encodeURIComponent).join('/')}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'fip-stats-updater',
  };

  // SHA del file attuale (serve per aggiornarlo) + evito commit se è identico
  let sha;
  const getRes = await fetch(`${base}?ref=${encodeURIComponent(branch)}`, { headers });
  if (getRes.status === 200) {
    const j = await getRes.json();
    sha = j.sha;
    try {
      const current = Buffer.from(j.content || '', 'base64').toString('utf8');
      if (current === contentStr) return { changed: false };
    } catch { /* se non riesco a confrontare, procedo col commit */ }
  } else if (getRes.status !== 404) {
    throw new Error(`GitHub GET ${getRes.status}: ${(await getRes.text()).slice(0, 200)}`);
  }

  const putRes = await fetch(base, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: `Aggiorna data.json (${new Date().toISOString()})`,
      content: Buffer.from(contentStr, 'utf8').toString('base64'),
      sha, // undefined al primo inserimento: GitHub lo accetta
      branch,
    }),
  });
  if (!putRes.ok) throw new Error(`GitHub PUT ${putRes.status}: ${(await putRes.text()).slice(0, 200)}`);
  return { changed: true };
}

module.exports = async (req, res) => {
  // Protezione: solo il Cron di Vercel (che invia il CRON_SECRET) può eseguire.
  const secret = process.env.CRON_SECRET;
  if (secret && req.headers.authorization !== `Bearer ${secret}`) {
    res.status(401).json({ ok: false, error: 'non autorizzato' });
    return;
  }
  try {
    const out = await buildData();
    const str = JSON.stringify(out, null, 2);
    const r = await commitDataJson(str);
    res.status(200).json({
      ok: true,
      changed: r.changed,
      season: out.season,
      teams: out.teams.length,
      generatedAt: out.generatedAt,
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
};
