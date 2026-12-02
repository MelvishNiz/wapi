import { Elysia } from "elysia";
import { store } from "../lib/db";

export const AccessTokenPlugin = () =>
  new Elysia({ name: "access-token" }).derive({ as: "scoped" }, ({ request }) => {
    const token = request.headers.get("access_token");
    if (!token) throw new Response("Unauthorized", { status: 401 });
    const comboId = store.verifyKey(token);
    if (!comboId) throw new Response("Forbidden", { status: 403 });
    return { token, comboId };
  });
