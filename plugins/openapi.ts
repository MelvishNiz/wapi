import openapi from "@elysiajs/openapi";
import Elysia from "elysia";
import pkg from "../package.json";
import { SessionAuthPlugin } from "./session-auth";

const excludedPaths = [
  "/",
  "/*",
  "/session",
  "/panel/api/dashboard",
  "/panel/api/status",
  "/panel/sse",
  "/panel/api/pairing-code",
  "/panel/api/restart",
  "/panel/api/logout",
  "/panel/api/send-message",
  "/panel/api/group-bot/commands",
  "/panel/api/group-bot/commands/:id",
  "/panel/api/group-bot/settings",
  "/chat-bot",
  "/api-keys",
  "/admins",
  "/panel/api/api-keys",
  "/panel/api/api-keys/:id",
  "/panel/api/api-keys/:id/key",
  "/panel/api/api-keys/:id/regenerate",
  "/panel/api/users",
  "/panel/api/users/:id",
  "/panel/api/users/:username/password",
  "/setup",
  "/login",
  "/auth/me",
  "/auth/setup",
  "/auth/login",
  "/auth/logout",
  "/assets/*",
];

export const OpenApiPlugin = () =>
  new Elysia()
    // Docs need a panel session
    .use(SessionAuthPlugin())
    // Openapi
    .use(
      openapi({
        exclude: {
          paths: excludedPaths,
        },
        documentation: {
          info: {
            title: `${pkg.title} | Documentation`,
            description: pkg.description,
            version: pkg.version,
          },
          components: {
            securitySchemes: {
              ACCESS_TOKEN: {
                type: "apiKey",
                in: "header",
                name: "ACCESS_TOKEN",
              },
            },
          },
          security: [{ ACCESS_TOKEN: [] }],
        },
      }),
    );
