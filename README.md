<p align="center">
  <img src="panel/src/assets/logo.svg" width="72" height="72" alt="WAPI logo">
</p>

<h1 align="center">WAPI</h1>

<p align="center">WhatsApp API gateway self-hosted dengan web panel dan bot command group dinamis.</p>

![Panel session (dark)](docs/screenshots/session-dark.png)

## Fitur

- REST API untuk kirim pesan WhatsApp (berbasis Baileys), dokumentasi OpenAPI di `/openapi`.
- Panel web: status session real-time, link device via QR atau pairing code, log aktivitas.
- Bot command untuk group: balasan teks atau webhook, on/off per command, whitelist pengirim.
- Tema gelap/terang (default ikut OS, bisa diganti lewat menu user di kanan atas), responsif sampai layar HP.

## Screenshot

| Chat Bot | Light mode | Mobile |
| --- | --- | --- |
| ![Chat Bot](docs/screenshots/bot-commands.png) | ![Panel light mode](docs/screenshots/session-light.png) | ![Panel mobile](docs/screenshots/mobile.png) |

## Development

```bash
bun install
bun run dev
```

URL:

```txt
API          http://localhost:3000
Panel        http://localhost:3000/panel
Chat Bot     http://localhost:3000/chat-bot
API Keys     http://localhost:3000/api-keys
API Docs     http://localhost:3000/openapi
```

## Production

Build server dan panel:

```bash
bun install --production
bun run build:all
```

Run:

```bash
bun run start
```

## Docker

Pakai image dari GitHub Container Registry (`ghcr.io/melvishniz/wapi:latest`):

```bash
docker compose up -d
```

Build sendiri dari source:

```bash
docker build -t ghcr.io/melvishniz/wapi:latest .
```

Data runtime disimpan di folder lokal:

```txt
credentials/
db/
logs/
```

## Setup & Auth

Tanpa file `.env`. Semua konfigurasi disimpan di SQLite (`db/wapi.sqlite`).

1. Buka `http://localhost:3000` pertama kali: diarahkan ke `/setup` untuk membuat akun admin.
2. Setelah itu panel memakai login biasa (`/login`, session cookie httpOnly 30 hari).
3. Buat API key di `/api-keys`. Key hanya ditampilkan sekali, bisa diberi tanggal kedaluwarsa, di-regenerate, atau dihapus. Kirim lewat header:

```bash
curl -H "access_token: wapi_xxx" http://localhost:3000/api/status
```

Whitelist pengirim bot diatur di halaman Chat Bot (menu Access). Admin bisa lebih dari satu, kelola di halaman Admins (`/admins`). API key bisa dilihat lagi dari halaman API keys. Lupa password? Reset lewat CLI (semua sesi user itu ikut dicabut):

```bash
bun run index.ts reset-password <username> [password]        # lokal, tanpa password = ditanya
docker compose exec wapi ./server reset-password <username> <password>
```

## Release & Docker Image

Release otomatis berjalan saat push ke `main` memakai semantic-release. Gunakan Conventional Commits, contoh:

```txt
feat: add command webhook params
fix: handle empty webhook response
```

Docker image otomatis dibuat oleh GitHub Actions untuk branch, PR, dan tag release ke:

```txt
ghcr.io/<owner>/<repo>
```

## API Documentation

Dokumentasi API lengkap tersedia di:

```txt
/openapi
```
