import cors from "@elysiajs/cors";
import { Elysia } from "elysia";
import Long from "long";
import { logger } from "./lib/logger";
import { LoggerPlugin } from "./plugins/logger";
import { OpenApiPlugin } from "./plugins/openapi";

(globalThis as typeof globalThis & { Long: typeof Long }).Long = Long;

// CLI: `reset-password <username> [password]` (works on `bun run index.ts` and the compiled ./server)
const cli = process.argv.indexOf("reset-password");
if (cli !== -1) {
  const [username, arg] = process.argv.slice(cli + 1);
  const password = arg ?? prompt("New password:");
  if (!username || !password || password.length < 8) {
    console.error("Usage: reset-password <username> [password]  (password min 8 chars)");
    process.exit(1);
  }
  const { store } = await import("./lib/db");
  const ok = await store.setPassword(username, password);
  console.log(
    ok
      ? `Password for "${username}" updated, all its sessions signed out.`
      : `User "${username}" not found. Users: ${
          store
            .listUsers()
            .map((u) => u.username)
            .join(", ") || "none"
        }`,
  );
  process.exit(ok ? 0 : 1);
}

const [{ ApiController }, { AuthController }, { PanelController }] = await Promise.all([
  import("./controllers/api.controller"),
  import("./controllers/auth.controller"),
  import("./controllers/panel.controller"),
]);

const app = new Elysia()
  // Plugins
  .use(cors())
  .use(LoggerPlugin())
  .use(AuthController)
  .use(OpenApiPlugin())
  // Controllers
  .use(ApiController)
  .use(PanelController)
  // Listen Port
  .listen(3000);

logger.info(`🦊 Elysia is running at ${app.server?.hostname}:${app.server?.port}`);
