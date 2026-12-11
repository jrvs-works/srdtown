import { z } from "@hono/zod-openapi";
import type { Context, MiddlewareHandler } from "hono";
import type { Env } from "../../env.ts";
import { ErrorBody } from "./schemas.ts";
import type { Refused } from "./writes.ts";

/** What every `/v1` route shares: the env, the refusal shape, the write guard. */
export type V1Env = { Bindings: Env; Variables: { userId: string | undefined } };

type Code = z.infer<typeof ErrorBody>["error"]["code"];
const STATUS = {
  invalid: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  unsupported: 415,
  rate_limited: 429,
  internal: 500,
} as const;

/** A refusal in the one shape every `/v1` route answers with. */
export function refuse<C extends Code>(c: Context<V1Env>, code: C, message: string) {
  return c.json({ error: { code, message } }, STATUS[code]);
}

/** This deployment's own origin, for the links an answer carries (feeds). */
export const origin = (c: Context<V1Env>) => new URL(c.req.url).origin;

/** A refusal a route documents, under its status. */
export const refusal = (description: string) => ({ content: { "application/json": { schema: ErrorBody } }, description });

export const json = <T extends z.ZodTypeAny>(schema: T, description: string) => ({
  content: { "application/json": { schema } },
  description,
});
export const Id = z.object({ id: z.string().min(1).max(80) });

/**
 * Only this origin's JSON, signed in or not: for the one write a stranger may
 * make (a typed username on a public listing). On the route, not global, so an
 * unknown path or method still answers 404 first.
 */
export const originGuard: MiddlewareHandler<V1Env> = async (c, next) => {
  const refusedWrite = foreignWrite(c);
  if (refusedWrite) return refusedWrite;
  await next();
  return undefined;
};

/** Put on every write route, so an unknown path or method still answers 404 first. */
export const writeGuard: MiddlewareHandler<V1Env> = async (c, next) => {
  const refusedWrite = foreignWrite(c);
  if (refusedWrite) return refusedWrite;
  if (!c.get("userId")) return refuse(c, "unauthenticated", "Sign in with Discord first.");
  await next();
  return undefined;
};

export const body = <T extends z.ZodTypeAny>(schema: T) => ({ body: { content: { "application/json": { schema } }, required: true } });

/** A shared write's refusal, in `/v1`'s words: somebody else's table is not found, as on every read. */
export function refused(c: Context<V1Env>, outcome: Refused) {
  switch (outcome.refused) {
    case "closed":
      return refuse(c, "conflict", outcome.message);
    case "door":
      return refuse(c, "forbidden", outcome.message);
    default:
      return refuse(c, "not_found", outcome.message);
  }
}

/**
 * Writes come only from this origin. The cookie is SameSite=Lax, which a
 * sibling subdomain still gets sent, so a write must be exactly JSON (no page
 * sends that cross-origin without a preflight this origin never answers) and,
 * when the browser says where it came from, from here.
 */
function foreignWrite(c: Context<V1Env>) {
  const mediaType = (c.req.header("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
  if (mediaType !== "application/json") return refuse(c, "unsupported", "Send JSON.");
  const fetchSite = c.req.header("sec-fetch-site");
  const from = c.req.header("origin");
  if ((fetchSite && fetchSite !== "same-origin") || (from && from !== new URL(c.req.url).origin)) {
    return refuse(c, "forbidden", "That did not come from Kith.");
  }
  return undefined;
}
