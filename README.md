<p align="center">
  <img src="panel/src/assets/logo.svg" width="72" height="72" alt="WAPI logo">
</p>

<h1 align="center">WAPI</h1>

<p align="center">Self-hosted WhatsApp API gateway with a web panel and dynamic group bot commands.</p>

| Dark | Light |
| --- | --- |
| ![Dashboard dark mode](docs/screenshots/dashboard-dark.png) | ![Dashboard light mode](docs/screenshots/dashboard-light.png) |

## Features

- REST API for sending WhatsApp messages (Baileys), OpenAPI docs at `/openapi`.
- Link a device via QR code or pairing code, with live session status and activity log.
- Group bot commands: text or webhook replies, per-command toggle, sender whitelist.
- API keys with optional expiry, multiple admins.
- Everything (config and WhatsApp auth) stored in SQLite, no `.env` needed.

## Quick start

```bash
docker compose up -d
```

Open `http://localhost:3000` and create the admin account. Data lives in `db/` and `logs/`.

## Usage

Create an API key on the API keys page, then send it in the `access_token` header:

```bash
curl -H "access_token: wapi_xxx" http://localhost:3000/api/status
```

Forgot your password? Reset it from the CLI (revokes that user's sessions):

```bash
docker compose exec wapi ./server reset-password <username> <password>
```

## Development

```bash
bun install
bun run dev
```

Production build: `bun run build:all`, then `bun run start`.

## License

Copyright (C) 2025-2026 Muhammad Syahrul. Licensed under [GPL-3.0](LICENSE).
