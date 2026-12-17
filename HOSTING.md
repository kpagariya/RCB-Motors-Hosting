# RCB Motors — Hosting notes

This package is source code only (no `.env`, no `node_modules`, no build
output, no uploaded images). The host builds everything from source.

## Option A — Docker (recommended)

```bash
cp .env.example .env   # then edit: set a real JWT_SECRET (32+ chars),
                       # OWNER_PASSWORD, CLIENT_URL / PUBLIC_SITE_URL to your domain
docker compose up -d --build
docker compose exec -e CONFIRM_DESTRUCTIVE_SEED=1 app sh -c "cd /app/server && npx prisma db seed"  # first deploy only
```

The app serves the built client + API on port 4000. Postgres runs in the
`db` service; uploads persist in the `rcb_motors_uploads` volume.

## Option B — VPS / PM2 (see README.md for the full guide)

```bash
npm ci && npm run build
cp .env.example .env   # NODE_ENV=production + real secrets / domain
npx prisma migrate deploy --schema=server/prisma/schema.prisma
CONFIRM_DESTRUCTIVE_SEED=1 npm run seed   # first deploy only
pm2 start ecosystem.config.cjs
```

Requires Node ≥ 20.11 and PostgreSQL 17. Uploaded images live in
`server/uploads` (or `UPLOADS_DIR`) — back that folder up separately and
keep it on persistent storage.

Full details: README.md · API contract: docs/API.md
