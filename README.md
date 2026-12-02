<p align="center">
  <img src="panel/src/assets/logo.svg" width="72" height="72" alt="WAPI logo">
</p>

<h1 align="center">WAPI</h1>

<p align="center">Self-hosted WhatsApp API gateway with a web panel and dynamic group bot commands.</p>

| Dark | Light |
| --- | --- |
| ![Dashboard dark mode](docs/screenshots/dashboard-dark.png) | ![Dashboard light mode](docs/screenshots/dashboard-light.png) |

| Sessions | Combos | API keys |
| --- | --- | --- |
| ![Sessions page](docs/screenshots/sessions.png) | ![Combos page](docs/screenshots/combos.png) | ![API keys page](docs/screenshots/api-keys.png) |

## Features

- REST API for sending WhatsApp messages and documents (Baileys), OpenAPI docs at `/openapi`.
- Multiple WhatsApp sessions, one per number. Link each via QR code or pairing code, with live status.
- Combos: group sessions behind an API key. Sends go to the session that last messaged the contact, else round robin; group sends only use sessions that are members.
- Anti-ban throttle: one send at a time per number, 1–2s apart.
- Group bot commands per session: text or webhook replies, per-command toggle, sender whitelist.
- API keys bound to a combo, with optional expiry. Multiple admins.
- Everything (config and WhatsApp auth) stored in SQLite, no `.env` needed. Single-session installs migrate to session `default` automatically.

## Quick start

```bash
docker compose up -d
```

Open `http://localhost:3000` and create the admin account. Data lives in `db/` and `logs/`.

## Usage

1. **Sessions**: create a session and link a phone (a `default` session exists on first run).
2. **Combos**: group one or more sessions.
3. **API keys**: create a key bound to a combo, then send it in the `access_token` header.

```bash
# Status of every session behind the key; ready = at least one can send
curl -H "access_token: wapi_xxx" http://localhost:3000/api/status

# Send a message (add -F document=@file.pdf to attach a file)
curl -H "access_token: wapi_xxx" -F to=6281234567890 -F message="Hello" \
  http://localhost:3000/api/send-message

# Send to a group
curl -H "access_token: wapi_xxx" -F group_id=120363000000000000 -F message="Hello" \
  http://localhost:3000/api/send-group-message
```

Send responses include `session_id`, the session that delivered the message.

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
