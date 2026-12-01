import staticPlugin from "@elysiajs/static";
import Elysia, { file, status, t } from "elysia";
import { store } from "../lib/db";
import { SESSION_COOKIE } from "../plugins/session-auth";

const html = () => file("./dist/index.html");
const redirect = (location: string) => new Response(null, { status: 302, headers: { location } });
export const password = t.String({ minLength: 8, maxLength: 256 });
export const credentials = t.Object({ username: t.String({ minLength: 3, maxLength: 64 }), password });

// Public routes: first-run setup, login/logout, panel assets
export const AuthController = new Elysia()
  .derive(({ request, cookie }) => ({
    startSession: (userId: number) =>
      cookie[SESSION_COOKIE]?.set({
        value: store.createSession(userId),
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 30 * 86_400,
        secure: new URL(request.url).protocol === "https:" || request.headers.get("x-forwarded-proto") === "https",
      }),
    sessionUser: () => {
      const token = cookie[SESSION_COOKIE]?.value;
      return typeof token === "string" ? store.getSessionUser(token) : null;
    },
  }))
  .get("/setup", ({ sessionUser }) => (store.hasUser() ? redirect(sessionUser() ? "/" : "/login") : html()))
  .get("/login", ({ sessionUser }) => (!store.hasUser() ? redirect("/setup") : sessionUser() ? redirect("/") : html()))
  .get("/auth/me", ({ sessionUser }) => ({ setupRequired: !store.hasUser(), user: sessionUser() }))
  .post(
    "/auth/setup",
    async ({ body, startSession }) => {
      if (!(await store.createFirstUser(body.username.trim(), body.password))) throw status(409, "Setup already completed");
      const userId = await store.verifyLogin(body.username.trim(), body.password);
      if (userId) startSession(userId);
      return { ok: true };
    },
    { body: credentials },
  )
  .post(
    "/auth/login",
    async ({ body, startSession }) => {
      const userId = await store.verifyLogin(body.username.trim(), body.password);
      if (!userId) throw status(401, "Wrong username or password");
      startSession(userId);
      return { ok: true };
    },
    { body: t.Object({ username: t.String(), password: t.String() }) },
  )
  .post("/auth/logout", ({ cookie }) => {
    const token = cookie[SESSION_COOKIE]?.value;
    if (typeof token === "string") store.deleteSession(token);
    cookie[SESSION_COOKIE]?.remove();
    return { ok: true };
  })
  .use(staticPlugin({ prefix: "/assets", assets: "./dist/assets" }));
