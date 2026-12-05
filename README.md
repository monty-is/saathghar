# SaathGhar

A flatmate-finding prototype for Pune. Find a room, or post one and find someone who fits the household.

## Run it

Needs Node.js 22.13 or newer. No separate database to install.

```bash
npm install
npm run seed     # optional sample data
npm run dev      # open http://localhost:5173
```

Sample logins (local only): `asha@example.com` or `rohan@example.com`, password `demo-password-123`.
To try chat, send a request as Rohan on Asha's listing, then log in as Asha in a private window and accept it.

Production-style run on your machine: `npm run build && npm start`, then open http://localhost:3001.

| Command | What it does |
|---|---|
| `npm test` | API and security tests |
| `npm run reports` | List reports. Add `-- hide 3`, `-- restore 3` (listing id) or `-- ban 7` (user id) |

To reset, stop the server and delete `data/`.

## Features
- Two journeys: browse rooms, or post a room and invite people looking for one
- Search by locality and radius, with a schematic area map
- Filters: rent, room type, date, furnishing, household, smoking, pets, vegetarian kitchen; shareable filter links
- Habit comparison that shows what matches and what to discuss
- Interest requests, accept or decline, then in-app chat (refreshes every 8 seconds)
- Saved places, mark as filled, edit and delete
- Move-in cost estimate and a before-you-pay checklist
- Report, block, data export, password change, account deletion

## Structure
```
server/  app.js (routes)  schema.js (validation)  db.js  auth.js  match.js  localities.js
src/     pages/  ui.jsx (shared parts)  lib.jsx (API client, labels)  styles.css
test/    api.test.js
```

## Extending it
- **New city:** edit `server/localities.js`, and the map bounds and labels in `AreaMap` (`src/ui.jsx`). Replace "Pune" in the copy.
- **New habit:** add it to `HABITS` in both `server/schema.js` and `src/lib.jsx`.
- **Bigger scale:** move to PostgreSQL with PostGIS, filter and paginate in SQL (this version filters in memory), and use WebSockets for chat.

## Deploying
Read `SECURITY.md` first. Set the variables in `.env.example` in your host's settings (the app does not read `.env` files by itself),
serve over HTTPS, keep `data/` on a persistent, backed-up disk, and never run the seed script.

## Not included yet
Photo uploads, email confirmation, password reset, notifications, payments, identity verification, an admin web panel, and languages other than English.
