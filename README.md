# Inschrijving familiebarbecue

Kleine Node-app voor online inschrijving: per persoon vlees of vegetarisch, met exact 3 vleesstukken per volwassene en 2 per kind.

## Lokaal draaien

```bash
npm install
npm run dev
```

Open http://localhost:3000

Optioneel admin-wachtwoord:

```bash
ADMIN_SECRET=jouw-geheim npm run dev
```

Admin: http://localhost:3000/admin.html

## Online zetten (Render — gratis tier)

1. Push dit project naar GitHub.
2. Ga naar [render.com](https://render.com) → **New** → **Web Service** → koppel je repo.
3. Render leest `render.yaml` of stel handmatig in:
   - **Build:** `npm install`
   - **Start:** `npm start`
4. Onder **Environment** voeg toe:
   - `ADMIN_SECRET` = een lang willekeurig wachtwoord (voor het organisatie-overzicht)
5. Deploy. Je krijgt een URL zoals `https://jankes-bbq.onrender.com`.

**Let op:** op de gratis Render-tier slaapt de app na inactiviteit; de eerste bezoeker kan ~30 seconden wachten.

### Persistentie

Inschrijvingen worden opgeslagen in `data/inschrijvingen.json`. Op Render blijft die disk bewaard tussen deploys, maar bij een **nieuwe service** of sommige resets kan data weg zijn. Maak regelmatig een backup via het admin-overzicht of exporteer via de API.

## Alternatief: Railway / Fly.io

Zelfde stappen: Node 18+, `npm start`, poort via `PORT`, zet `ADMIN_SECRET`.

## Vleesopties aanpassen

Pas de array `MEAT_OPTIONS` in `server.js` aan; de frontend haalt de lijst op via `/api/config`.
