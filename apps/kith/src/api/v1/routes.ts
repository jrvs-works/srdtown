import { OpenAPIHono, createRoute, z } from "@hono/zod-openapi";
import type { Context, MiddlewareHandler } from "hono";
import type { Env } from "../../env.ts";
import { sessionFrom } from "../../console/session.ts";
import {
  Agenda,
  Campaign,
  CampaignSessions,
  CampaignSummary,
  Circle,
  ErrorBody,
  GameDay,
  Me,
  Poll,
  Seat,
  Session,
} from "./schemas.ts";
import { gameDayOf, gameDaysOf, pollOf } from "./days-polls.ts";
import { actorOf, answerDates, answerSession, seatAtDay, type Refused } from "./writes.ts";
import { freshViewerIn } from "./viewer.ts";
import { circleOfGameDay } from "../../circles/index.ts";
import { circleFor, meFor } from "./me.ts";
import { agendaOf, campaignOf, campaignsOf, rosterOf, sessionOf, sessionsOf } from "./campaigns.ts";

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
const STATUS = {
  invalid: 400,
  unauthenticated: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  unsupported: 415,
  internal: 500,
} as const;

/** A refusal in the one shape every `/v1` route answers with. */
export function refuse<C extends Code>(c: Context<V1Env>, code: C, message: string) {
  return c.json({ error: { code, message } }, STATUS[code]);
}

/** This deployment's own origin, for the links an answer carries (feeds). */
const origin = (c: Context<V1Env>) => new URL(c.req.url).origin;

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

const json = <T extends z.ZodTypeAny>(schema: T, description: string) => ({
  content: { "application/json": { schema } },
  description,
});
const Id = z.object({ id: z.string().min(1).max(80) });

const agendaRoute = createRoute({
  method: "get",
  path: "/me/agenda",
  summary: "Every session on your calendar for the next six weeks, with your answer",
  responses: { 200: json(Agenda, "Your agenda"), 401: refusal("Not signed in") },
});

const campaignsRoute = createRoute({
  method: "get",
  path: "/campaigns",
  summary: "The campaigns you sit at or run",
  responses: {
    200: json(z.object({ campaigns: z.array(CampaignSummary) }), "Your campaigns"),
    401: refusal("Not signed in"),
  },
});

const campaignRoute = createRoute({
  method: "get",
  path: "/campaigns/{id}",
  summary: "One campaign you can see, and what you may do at it",
  request: { params: Id },
  responses: { 200: json(Campaign, "The campaign"), 400: refusal("A malformed id"), 404: refusal("Not one you can see") },
});

const rosterRoute = createRoute({
  method: "get",
  path: "/campaigns/{id}/roster",
  summary: "Its seats: people for those at the table, characters for everybody who can see it",
  request: { params: Id },
  responses: {
    200: json(z.object({ roster: z.array(Seat) }), "The roster, GMs first"),
    400: refusal("A malformed id"),
    404: refusal("Not one you can see"),
  },
});

const campaignSessionsRoute = createRoute({
  method: "get",
  path: "/campaigns/{id}/sessions",
  summary: "Its coming sessions with their answers, and the ones played (signed in only)",
  request: { params: Id },
  responses: {
    200: json(CampaignSessions, "Its sessions"),
    400: refusal("A malformed id"),
    404: refusal("Not one you can see"),
  },
});

const sessionRoute = createRoute({
  method: "get",
  path: "/sessions/{id}",
  summary: "One session and who has answered, for the people at its table",
  request: { params: Id },
  responses: {
    200: json(Session, "The session"),
    400: refusal("A malformed id"),
    401: refusal("Not signed in"),
    404: refusal("Not one at your table"),
  },
});

const gameDaysRoute = createRoute({
  method: "get",
  path: "/game-days",
  summary: "The game days still to come that you can see, soonest first",
  responses: { 200: json(z.object({ gameDays: z.array(GameDay) }), "Game days") },
});

const gameDayRoute = createRoute({
  method: "get",
  path: "/game-days/{id}",
  summary: "One game day and its seats",
  request: { params: Id },
  responses: { 200: json(GameDay, "The day"), 400: refusal("A malformed id"), 404: refusal("Not one you can see") },
});

const pollRoute = createRoute({
  method: "get",
  path: "/polls/{id}",
  summary: "A date poll: its dates, how many can make each, and your answers",
  request: { params: Id },
  responses: { 200: json(Poll, "The poll"), 400: refusal("A malformed id"), 404: refusal("Not one you can see") },
});

/** Put on every write route, so an unknown path or method still answers 404 first. */
const writeGuard: MiddlewareHandler<V1Env> = async (c, next) => {
  const refusedWrite = foreignWrite(c);
  if (refusedWrite) return refusedWrite;
  if (!c.get("userId")) return refuse(c, "unauthenticated", "Sign in with Discord first.");
  await next();
  return undefined;
};

const body = <T extends z.ZodTypeAny>(schema: T) => ({ body: { content: { "application/json": { schema } }, required: true } });

const rsvpRoute = createRoute({
  method: "put",
  path: "/sessions/{id}/rsvp",
  middleware: [writeGuard] as const,
  summary: "Say whether you can make a session, as its attendance buttons do",
  request: {
    params: Id,
    ...body(
      z.object({
        intent: z.enum(["in", "out", "maybe"]),
        note: z.string().max(500).optional().openapi({ description: "A line beside your answer; empty takes it off." }),
      }),
    ),
  },
  responses: {
    200: json(Session, "The session, with your answer"),
    400: refusal("Not an answer"),
    401: refusal("Not signed in"),
    403: refusal("Not sent from Kith"),
    404: refusal("Not a session at your table"),
    409: refusal("It has stopped taking answers"),
    415: refusal("Not JSON"),
  },
});

const seatRoute = createRoute({
  method: "put",
  path: "/game-days/{id}/seat",
  middleware: [writeGuard] as const,
  summary: "Take a seat at a game day, queue for one, say you're interested, or give it back",
  request: { params: Id, ...body(z.object({ action: z.enum(["seat", "waitlist", "interested", "out"]) })) },
  responses: {
    200: json(GameDay, "The day, with your seat"),
    400: refusal("Not an action"),
    401: refusal("Not signed in"),
    403: refusal("Not let into the circle's server, or not sent from Kith"),
    404: refusal("Not one you can see"),
    409: refusal("Seating is closed"),
    415: refusal("Not JSON"),
  },
});

const pollResponseRoute = createRoute({
  method: "put",
  path: "/polls/{id}/response",
  middleware: [writeGuard] as const,
  summary: "The dates you can make, all at once; an empty list is none of them",
  request: { params: Id, ...body(z.object({ dates: z.array(z.string().max(80)).max(50) })) },
  responses: {
    200: json(Poll, "The poll, with your answers"),
    400: refusal("Not a list of dates"),
    401: refusal("Not signed in"),
    403: refusal("Not sent from Kith"),
    404: refusal("Not a poll asked of you"),
    409: refusal("It has stopped taking answers"),
    415: refusal("Not JSON"),
  },
});

/** A shared write's refusal, in `/v1`'s words: somebody else's table is not found, as on every read. */
function refused(c: Context<V1Env>, outcome: Refused) {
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

  v1.openapi(agendaRoute, async (c) => {
    const userId = c.get("userId");
    if (!userId) return refuse(c, "unauthenticated", "Sign in with Discord first.");
    return c.json(await agendaOf(c.env, userId, new Date()), 200);
  });

  v1.openapi(campaignsRoute, async (c) => {
    const userId = c.get("userId");
    if (!userId) return refuse(c, "unauthenticated", "Sign in with Discord first.");
    return c.json({ campaigns: await campaignsOf(c.env, userId) }, 200);
  });

  v1.openapi(campaignRoute, async (c) => {
    const campaign = await campaignOf(c.env, c.req.valid("param").id, c.get("userId"), origin(c), new Date());
    if (!campaign) return refuse(c, "not_found", "No such campaign.");
    return c.json(campaign, 200);
  });

  v1.openapi(rosterRoute, async (c) => {
    const roster = await rosterOf(c.env, c.req.valid("param").id, c.get("userId"), origin(c), new Date());
    if (!roster) return refuse(c, "not_found", "No such campaign.");
    return c.json({ roster }, 200);
  });

  v1.openapi(campaignSessionsRoute, async (c) => {
    const sessions = await sessionsOf(c.env, c.req.valid("param").id, c.get("userId"), origin(c), new Date());
    if (!sessions) return refuse(c, "not_found", "No such campaign.");
    return c.json(sessions, 200);
  });

  v1.openapi(sessionRoute, async (c) => {
    const userId = c.get("userId");
    if (!userId) return refuse(c, "unauthenticated", "Sign in with Discord first.");
    const session = await sessionOf(c.env, c.req.valid("param").id, userId);
    if (!session) return refuse(c, "not_found", "No such session.");
    return c.json(session, 200);
  });

  v1.openapi(gameDaysRoute, async (c) => c.json({ gameDays: await gameDaysOf(c.env, c.get("userId"), new Date()) }, 200));

  v1.openapi(gameDayRoute, async (c) => {
    const day = await gameDayOf(c.env, c.req.valid("param").id, c.get("userId"));
    if (!day) return refuse(c, "not_found", "No such game day.");
    return c.json(day, 200);
  });

  v1.openapi(pollRoute, async (c) => {
    const poll = await pollOf(c.env, c.req.valid("param").id, c.get("userId"));
    if (!poll) return refuse(c, "not_found", "No such poll.");
    return c.json(poll, 200);
  });

  v1.openapi(rsvpRoute, async (c) => {
    const actor = await actorOf(c.env, c.get("userId")!);
    if (!actor) return refuse(c, "unauthenticated", "Sign in with Discord first.");
    const { id } = c.req.valid("param");
    const { intent, note } = c.req.valid("json");
    const outcome = await answerSession(c.env, id, actor, intent, note);
    if ("refused" in outcome) return refused(c, outcome);
    const session = await sessionOf(c.env, id, actor.id);
    if (!session) return refuse(c, "not_found", "No such session.");
    return c.json(session, 200);
  });

  v1.openapi(seatRoute, async (c) => {
    const actor = await actorOf(c.env, c.get("userId")!);
    if (!actor) return refuse(c, "unauthenticated", "Sign in with Discord first.");
    const { id } = c.req.valid("param");
    const viewer = await freshViewerIn(c.env, actor.id, await circleOfGameDay(c.env, id));
    const outcome = await seatAtDay(c.env, id, actor, c.req.valid("json").action, viewer);
    if ("refused" in outcome) return refused(c, outcome);
    const day = await gameDayOf(c.env, id, actor.id);
    if (!day) return refuse(c, "not_found", "No such game day.");
    return c.json(day, 200);
  });

  v1.openapi(pollResponseRoute, async (c) => {
    const actor = await actorOf(c.env, c.get("userId")!);
    if (!actor) return refuse(c, "unauthenticated", "Sign in with Discord first.");
    const { id } = c.req.valid("param");
    const outcome = await answerDates(c.env, id, actor, c.req.valid("json").dates);
    if ("refused" in outcome) return refused(c, outcome);
    const poll = await pollOf(c.env, id, actor.id);
    if (!poll) return refuse(c, "not_found", "No such poll.");
    return c.json(poll, 200);
  });

  v1.doc31("/openapi.json", {
    openapi: "3.1.0",
    info: { title: "Kith API", version: "1", description: "Your games on Kith: people, time and words." },
  });

  // Anything else under /v1 is a JSON 404, never the site's page.
  v1.all("*", (c) => refuse(c, "not_found", "No such route."));

  return v1;
}
