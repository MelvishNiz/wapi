import { Elysia } from "elysia";
import { store } from "../lib/db";

export const SESSION_COOKIE = "session";

const redirect = (location: string) => new Response(null, { status: 302, headers: { location } });

export const SessionAuthPlugin = () =>
  new Elysia({ name: "session-auth" }).derive({ as: "scoped" }, ({ request, cookie }) => {
    // CSRF: reject cross-origin requests carrying the session cookie
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== new URL(request.url).host) throw new Response("Forbidden", { status: 403 });

    const token = cookie[SESSION_COOKIE]?.value;
    const user = typeof token === "string" ? store.getSessionUser(token) : null;
    if (user) return { user };

    // Page navigations go to setup/login; API calls get 401
    if (request.method === "GET" && request.headers.get("accept")?.includes("text/html")) throw redirect(store.hasUser() ? "/login" : "/setup");
    throw new Response("Unauthorized", { status: 401 });
  });
