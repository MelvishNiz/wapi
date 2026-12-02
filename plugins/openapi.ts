import openapi from "@elysiajs/openapi";
import Elysia from "elysia";
import pkg from "../package.json";
import { SessionAuthPlugin } from "./session-auth";

// Docs cover the public /api routes only
const excludedPaths = /^(?!\/api\/)/;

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
