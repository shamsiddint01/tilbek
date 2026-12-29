# Putting tilbek online

One image holds the backend and the three websites, so one address is enough. It
needs a PostgreSQL database next to it. Nothing here publishes the site by
itself.

## What happens on every start

1. The database gets any new tables.
2. An empty database gets the 1,008 words, the roles and the first Super Admin
   (`SETUP_ADMIN_USERNAME`, `SETUP_ADMIN_PASSWORD`, at least 12 characters).
   Words and rights changed later in the admin site are not touched.
3. The start stops with an error if `user`, `admin` or `superadmin` still has
   the sample password `123`.

Never run `npm run seed:demo` on the online database.

## Way 1: free, on Render and Neon

Limits: the site sleeps after 15 minutes without visitors and the next visitor
waits about a minute. A restart ends open games.

1. Neon: make a project in Frankfurt and copy its connection address.
2. Render: New, Blueprint, choose the GitHub repository. `render.yaml` holds
   the settings.
3. Render asks for three values: `DATABASE_URL` (the address from Neon) and
   your own `SETUP_ADMIN_USERNAME` and `SETUP_ADMIN_PASSWORD`. If the free plan
   is refused there, make a Web Service by hand with the same values.
   Every push to the repository then updates the site.
4. `render.yaml` also makes the admin site, `tilbek-admin`, and the superadmin
   site, `tilbek-superadmin`, as free static sites. If an address is not
   `https://NAME.onrender.com`, put the real one in `CORS_ORIGINS`, or signing
   in there fails.

## Way 2: your own server

Needs a Linux server with 1 GB of memory or more, Docker, and a domain with
three names (site, admin and superadmin) that point to the server.

1. Copy the project to the server.
2. `cp deploy/online.env.example .env`, then fill in `.env`.
3. `docker compose up -d --build`

Caddy gets the https certificates by itself. Building needs more memory than
running; on a 1 GB server, build the image elsewhere or add swap first.

- New version: copy the new code, then `docker compose up -d --build`.
- Backups: one file a day in `backups/`, kept for 14 days. Copy them to
  another computer too: they are lost together with the server.
- Bring a backup back (replaces everything in the database):
  `docker compose stop app`, then
  `cat backups/FILE.dump | docker compose exec -T db pg_restore -U tilbek -d tilbek --clean --if-exists`,
  then `docker compose start app`.

## After the first start

1. Sign in to the superadmin site with the account from step 2 above, then remove
   both `SETUP_ADMIN_` settings.
2. Settings, Registration: sign-up is closed. Open it when friends should make
   their own accounts. With approval on, you let each person in. New accounts
   already get the Learner role.
3. Play one friends game from two phones.

## New and corrected words

Every start brings the words in `src/database/word-content-data.ts` to the
database, each version once. Text that a person edited stays, and nothing is
deleted. A word that is new also needs its `pronunciation` in that file. The log
says how many words changed and which ones were left alone.

## Visitor addresses

`TRUST_PROXY` is the number of proxies in front of the backend. It is 1 for way
2. On Render, open `/api/health/address` on the site: `forwardedFor` is the
number of addresses the proxies wrote, and `address` must be your own. If it is too low, all visitors
share one limit of 30 sign-ins a minute. If it is too high, anyone can fake
their address.

## Limits to know

- Run only one copy of the backend: open games live in its memory.
- There is no "forgot password". A Super Admin sets a new one.
