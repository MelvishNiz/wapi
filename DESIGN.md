---
name: WAPI
description: Self-hosted WhatsApp gateway panel. Dark zinc, WhatsApp-emerald accent, light mode via OS default or user-menu toggle.
colors:
  canvas: "#09090b"
  surface: "#111113"
  sunken: "#18181b"
  raised: "#27272a"
  sidebar: "#18181b"
  sidebar-hover: "#27272a"
  line: "#27272a"
  line-strong: "#3f3f46"
  ink: "#fafafa"
  muted: "#a1a1aa"
  faint: "#8b8b94"
  accent: "#10b981"
  accent-hover: "#34d399"
  accent-ink: "#022c1d"
  ok: "#22c55e"
  warn: "#f59e0b"
  danger: "#ef4444"
typography:
  headline: { fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif", fontSize: "1.5rem", fontWeight: 600, letterSpacing: "-0.025em" }
  title: { fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif", fontSize: "1rem", fontWeight: 600 }
  body: { fontFamily: "Geist, ui-sans-serif, system-ui, sans-serif", fontSize: "0.875rem", fontWeight: 400 }
  code: { fontFamily: "ui-monospace, SF Mono, Cascadia Code, Roboto Mono, Consolas, monospace", fontSize: "0.8125rem" }
rounded:
  sm: "6px"
  md: "8px"
  lg: "12px"
  full: "999px"
components:
  button-primary: { backgroundColor: "{colors.accent}", textColor: "{colors.accent-ink}", rounded: "{rounded.md}" }
  field: { backgroundColor: "{colors.canvas}", textColor: "{colors.ink}", rounded: "{rounded.md}" }
  panel: { backgroundColor: "{colors.surface}", rounded: "{rounded.lg}" }
---

# Design System: WAPI

## Overview
A modern developer-tool panel in the Vercel/Linear family. Dark by default, with a light palette on `:root[data-theme="light"]`. The theme defaults to the OS (`prefers-color-scheme`), is set before paint in `index.html`, and the header toggle saves the choice to localStorage; tokens are redefined there rather than per component. The accent is WhatsApp emerald. Brand detail lives in the logo tile, the accent, and monospace for machine values.

## Colors
- Neutrals are zinc: canvas < surface < sunken < raised.
- **Accent**: primary actions, selection, switch-on, focus ring.
- **ok / warn / danger** are for status only. Components set `data-tone="ok|warn|danger"`, which exposes `--tone`, `--tone-soft` and `--tone-text`.

## Layout
- A 15rem expanded sidebar with labelled nav (Session, Chat Bot, API keys, Admins), API docs and the session status label (no phone number) at the bottom. Below 1024px it becomes a scrollable top bar.
- A sticky header (blurred canvas) carries the page title and subtitle on the left and, on the right, the theme toggle then the user menu (change password, sign out with confirm). Pages don't repeat the title.
- `/setup` and `/login` drop the sidebar: one centered `.panel` card (max-w-sm) with the logo, fields and a full-width primary button.
- A new or regenerated API key appears once in an accent-bordered panel with Copy; after dismissal only the prefix remains.
- The sidebar sits one step lighter than the canvas (`sidebar` token: #18181b dark, #ffffff light) so it reads as a separate plane. The active nav item uses `sidebar-hover` plus the accent icon colour.
- Logo: `panel/src/assets/logo.svg`, an emerald tile holding a white chat bubble with a W. It is also the favicon.
- Content is capped at `max-w-7xl`.
- Chat Bot is one full-width list. The toolbar holds search, the access button (opens the sender whitelist in a modal) and New command.

## Components
- **Session status**: a page-title badge plus a status card with a tone icon, plain-language title, `state`/`connection` chips, and actions. Only the `ok` dot pulses.
- **Segmented control** (`.segmented`): used for tabs and filters.
- **Buttons**: `.btn` is outlined, `.btn-primary` is an accent fill used once per view, and `.btn-danger` always asks for confirmation.
- **Dialogs**: Headless UI via `Modal.vue` (focus trap, Esc, click-outside). Confirm with `await confirmDialog({...})` (rendered once in `App.vue`) instead of `window.confirm`. Cancel comes first so it gets focus. Irreversible actions use `danger` (`.btn-destructive`). Short forms (new API key) and one-time secrets go in a modal.
- **Command editor**: a wide modal (`Modal wide`): form on the left, a WhatsApp-style live preview on the right (sample group data, editable test message). Sticky footer, Ctrl/Cmd+Enter to save, Esc or click-outside asks inline in the footer before discarding unsaved changes (no stacked dialog).

## Don'ts
- Don't use gradient text, glass decoration, or nested bordered cards.
- Don't use status colours as decoration.
- Don't render user or server text with `innerHTML`.
