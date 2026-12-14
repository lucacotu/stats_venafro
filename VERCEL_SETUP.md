# Aggiornamento automatico statistiche via Vercel (gratis, regione EU)

I runner di GitHub Actions escono da IP USA, che il server FIP blocca (errore 502).
Vercel esegue lo stesso aggiornamento da un IP **europeo** (Francoforte), che il
server FIP accetta. Il Cron di Vercel gira **1 volta al giorno**, scarica le
statistiche e scrive `data.json` nel repo; GitHub Pages ripubblica il sito.

File aggiunti/aggiornati nel repo:
- `api/update.js`  → funzione serverless che fa fetch + commit di `data.json`
- `vercel.json`    → regione EU + Cron giornaliero
- `fetch-stats.js` → aggiunta `buildData()` riutilizzabile + ritentativi sui 5xx

## 1) Crea un token GitHub (per scrivere data.json)
1. GitHub → Settings → Developer settings → **Fine-grained tokens** → *Generate new token*.
2. Repository access: **Only select repositories** → `lucacotu/stats_venafro`.
3. Permissions → Repository permissions → **Contents: Read and write**.
4. Genera e **copia** il token (lo incollerai su Vercel come `GH_TOKEN`).

## 2) Crea il progetto su Vercel (gratis, login con GitHub, nessuna carta)
1. Vai su vercel.com → *Sign Up* / *Log in* **con GitHub**.
2. *Add New…* → **Project** → importa il repo `stats_venafro`.
3. Framework Preset: **Other** (è un sito statico + una funzione). Non serve build.
4. Prima di cliccare *Deploy*, apri **Environment Variables** e aggiungi (ambiente *Production*):

   | Nome          | Valore                                   |
   |---------------|------------------------------------------|
   | `FIP_EMAIL`   | la tua mail FIP                          |
   | `FIP_PASSWORD`| la tua password FIP                      |
   | `GH_TOKEN`    | il token creato al passo 1               |
   | `GH_REPO`     | `lucacotu/stats_venafro`                 |
   | `GH_BRANCH`   | `main`                                   |
   | `GH_PATH`     | `data.json`                              |
   | `CRON_SECRET` | *(il valore privato che ti ho dato in chat)*        |

5. **Deploy**.

## 3) Prova subito (senza aspettare il Cron)
Dal terminale (sostituisci il nome del progetto con quello assegnato da Vercel):

```bash
curl -H "Authorization: Bearer IL_TUO_CRON_SECRET" \
  https://NOME-PROGETTO.vercel.app/api/update
```

Risposta attesa: `{"ok":true,"changed":true,"season":"2026/2027","teams":2,...}`.
Controlla che su GitHub sia comparso un commit "Aggiorna data.json …" e che il sito si aggiorni.

## 4) Cron automatico
È già configurato in `vercel.json` per girare ogni giorno alle **07:00 UTC**
(~08:00 in Italia d'inverno). Lo vedi in Vercel → progetto → **Settings → Cron Jobs**.
Da lì puoi anche lanciarlo a mano con *Run*.

## Note
- Il piano Hobby di Vercel consente il Cron **una volta al giorno** (ti andava bene).
- Le credenziali restano solo nelle Environment Variables di Vercel: non sono nel codice.
- La vecchia GitHub Action è stata disattivata (niente più notifiche di errore 502).
