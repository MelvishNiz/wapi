# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Mixed audience (confirmed 2026-12-01):
- **Developer / ops** who self-host the gateway: pair a WhatsApp number once (QR or pairing code), then return occasionally to check the session, restart it, or debug through the activity log.
- **Non-technical admin** who manages day-to-day group bot commands (text replies, HTTP/webhook commands, admin whitelist) without reading the API.

## Product Purpose

WAPI is a self-hosted WhatsApp API gateway (Baileys + Elysia on Bun). It exposes a REST API (`/openapi`) for sending and receiving WhatsApp messages and a protected web panel to link the WhatsApp account and run a global group bot. Success: the operator can tell at a glance whether the session is live, get it linked fast when it is not, and keep bot commands correct.

## Operating Context

- No env config. First run opens `/setup` to create the first admin; after that `/login` issues an httpOnly session cookie. Panel pages: `/panel` (session), `/chat-bot` (commands + sender whitelist), `/api-keys` (multiple REST keys, optional expiry, regenerate; verified by SHA-256, plaintext also stored so admins can view it), `/admins` (multiple equal admins). All state lives in `db/wapi.sqlite`.
- Session status streams over SSE (`/panel/sse`) once per second: `state` (`READY`, `NOT_READY`, `AUTH_REQUIRED`), `connection` (`connecting`, `open`, `close`), user id/name, QR string, pairing code.
- Linking: scan the QR with the phone's WhatsApp > Linked devices, or request an 8-character pairing code for a phone number.
- Actions: restart session (process exits and restarts), logout (clears credentials), send a test message to the linked number.
- Bot commands apply globally to every group the account is in; triggers start with `/` and may carry named params like `{date}`.
- Runs locally, in Docker, or from a compiled binary.

## Capabilities and Constraints

- Command types: `text` (reply template) and `webhook` (GET query params or POST JSON body, optional WhatsApp reply with fallback text).
- Template variables: `{text}`, `{sender}`, `{param_1}`, `{param_text}`, `{params}`, `{group_name}`, `{group_id}`, `{participant_count}`, `{admin_count}`, `{description}`, `{owner}`, `{created_at}`, plus named trigger params.
- Limits: trigger 64 chars, description 160, response 4000, webhook body 8000.
- Admin whitelist: list of numbers/JIDs; empty means every group member may run commands.
- The activity log is client-side only (actions taken from this browser and stream state); there is no server log endpoint.
- Stack: Vue 3 + Tailwind CSS 4 + Iconify (material-symbols), built with Vite into `dist/`.

## Brand Commitments

None binding. The product name is "WAPI". UI copy mixes English labels with some Indonesian helper text.

## Evidence on Hand

Real data only comes from the live session and the user's own commands. There are no customers, metrics, or screenshots to cite; never fabricate them.

## Product Principles

1. Session truth first: whether WhatsApp is linked must be unmistakable from across the room.
2. Linking is a guided task, not a widget: QR and pairing code are two routes to one goal.
3. Commands are content the admin owns: scanning, finding, and toggling them must be fast; editing must be safe.
4. Nothing secret leaves the server.
