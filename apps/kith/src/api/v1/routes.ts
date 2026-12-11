import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import type { Context } from "hono";
import type { Env } from "../../env.ts";
import { sessionFrom } from "../../console/session.ts";
import { Circle, ErrorBody, Me } from "./schemas.ts";
import { circleFor, meFor } from "./me.ts";

/**
 * `/api/v1`: Kith's API, one service layer with three doors (the plan:
 * https://claude.ai/artifact/4d1rstRsEW9QXZA8A9h2ZS). This is the first door,
 * kith.town's own, behind the sign-in cookie; the gateway (phase 12) and the
 * bearer door (phase 13) pass a viewer to the same functions.
 *
 * Every answer is for the viewer and filtered by `src/hub/visibility.ts`: the
 * id comes off the cookie, never off the request. `/v1` changes only by
 * addition; a removal is `/v2`.
 */
export type V1Env = { Bindings: Env; Variables: { userId: string | undefined } };

type Code = z.infer<typeof ErrorBody>["error"]["code"];
const STATUS = { invalid: 400, unauthenticated: 401, forbidden: 403, not_found: 404, internal: 500 } as const;

/** A refusal in the one shape every `/v1` route answers with. */
export function refuse<C extends Code>(c: Context<V1Env>, code: C, message: string) {
  return c.json({ error: { code, message } }, STATUS[code]);
}

/** A refusal a route documents, under its status. */
const refusal = (description: string) => ({ content: { "application/json": { schema: ErrorBody } }, description });

const meRoute = createRoute({
  method: "get",
  path: "/me",
  summary: "Who you are, and your circles with your role in each",
  responses: {
    200: { content: { "application/json": { schema: Me } }, description: "You" },
    401: refusal("Not signed in"),
  },
});

const circleRoute = createRoute({
  method: "get",
  path: "/circles/{id}",
  summary: "One of your circles",
  request: { params: z.object({ id: z.string().min(1).max(80) }) },
  responses: {
    200: { content: { "application/json": { schema: Circle } }, description: "The circle" },
    400: refusal("A malformed id"),
    401: refusal("Not signed in"),
    404: refusal("Not one of your circles"),
  },
});

export function v1Routes() {
  const v1 = new OpenAPIHono<V1Env>({
    defaultHook: (result, c) => {
      if (!result.success) {
        return c.json({ error: { code: "invalid" as const, message: result.error.issues[0]?.message ?? "Bad request." } }, 400);
      }
      return undefined;
    },
  });

  // Only who is asking. Whether they run a circle is asked per circle, where
  // a route needs it, never for every request.
  v1.use("*", async (c, next) => {
    const session = await sessionFrom(c.env, c.req.header("cookie"), new Date());
    c.set("userId", session?.userId);
    await next();
  });

  v1.onError((error, c) => {
    console.error("v1 failed", c.req.method, c.req.path, error);
    return refuse(c, "internal", "Something went wrong on Kith's side.");
  });

  v1.openapi(meRoute, async (c) => {
    const userId = c.get("userId");
    if (!userId) return refuse(c, "unauthenticated", "Sign in with Discord first.");
    const me = await meFor(c.env, userId);
    if (!me) return refuse(c, "unauthenticated", "Sign in with Discord first.");
    return c.json(me, 200);
  });

  v1.openapi(circleRoute, async (c) => {
    const userId = c.get("userId");
    if (!userId) return refuse(c, "unauthenticated", "Sign in with Discord first.");
    const circle = await circleFor(c.env, c.req.valid("param").id, userId);
    // Somebody else's circle and no circle at all answer the same.
    if (!circle) return refuse(c, "not_found", "No such circle.");
    return c.json(circle, 200);
  });

  v1.doc31("/openapi.json", {
    openapi: "3.1.0",
    info: { title: "Kith API", version: "1", description: "Your games on Kith: people, time and words." },
  });

  // Anything else under /v1 is a JSON 404, never the site's page.
  v1.all("*", (c) => refuse(c, "not_found", "No such route."));

  return v1;
}
