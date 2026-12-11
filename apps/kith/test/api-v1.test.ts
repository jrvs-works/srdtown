import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db, schema } from "../src/db/index.ts";
import { SETTING_KEYS, setSetting } from "../src/db/settings.ts";
import { createApp } from "../src/http/app.ts";
import { SESSION_COOKIE, issueSession } from "../src/console/cookies.ts";
import { forgetOrganisers } from "../src/http/hub.ts";
import { FIRST_CIRCLE_ID } from "../src/circles/index.ts";
import { resetSettings } from "./reset-settings.ts";

/**
 * `/api/v1`, the cookie door. What matters: it answers anybody signed in, for
 * themselves only; a circle that isn't yours is the same as no circle; and
 * every refusal has the one shape.
 */
const app = createApp();
const realFetch = globalThis.fetch;
const ORGANISER_ROLE = "role-organiser";
let roles: Record<string, string[]> = {};

function v1Env() {
  return {
    ...env,
    CONSOLE_SESSION_SECRET: "a-secret",
    DISCORD_APPLICATION_ID: "app-1",
    DISCORD_CLIENT_SECRET: "shh",
    DISCORD_BOT_TOKEN: "bot-token",
  };
}

async function as(userId: string) {
  return `${SESSION_COOKIE}=${await issueSession(v1Env(), userId, new Date())}`;
}

function get(path: string, cookie?: string) {
  return app.fetch(
    new Request(`https://kith.test/api/v1${path}`, { headers: cookie ? { cookie } : {} }),
    v1Env(),
  );
}

function put(path: string, body: unknown, cookie?: string, headers: Record<string, string> = {}) {
  return app.fetch(
    new Request(`https://kith.test/api/v1${path}`, {
      method: "PUT",
      headers: { "content-type": "application/json", ...(cookie ? { cookie } : {}), ...headers },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
    v1Env(),
  );
}

async function wipe() {
  for (const table of [
    "poll_responses",
    "poll_dates",
    "date_polls",
    "attendance",
    "sessions",
    "signups",
    "game_days",
    "campaign_members",
    "campaigns",
    "games",
    "discord_tokens",
    "users",
  ]) {
    await env.DB.prepare(`DELETE FROM ${table}`).run();
  }
  await env.DB.prepare("DELETE FROM circle_settings").run();
  await env.DB.prepare("DELETE FROM circle_organisers").run();
  await env.DB.prepare(`DELETE FROM circles WHERE id <> '${FIRST_CIRCLE_ID}'`).run();
  await resetSettings();
}

beforeEach(async () => {
  roles = {};
  forgetOrganisers();
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const member = url.match(/\/members\/(\d+)/);
    if (member) return Response.json({ roles: roles[member[1]!] ?? [] });
    return new Response("unexpected", { status: 500 });
  }) as typeof fetch;

  await wipe();
  await setSetting(env, SETTING_KEYS.guildId, "g1", FIRST_CIRCLE_ID);
  await setSetting(env, SETTING_KEYS.organiserRoleId, ORGANISER_ROLE, FIRST_CIRCLE_ID);
  await db(env).insert(schema.users).values([
    { discordId: "1001", username: "ada", globalName: "Ada", feedToken: "t-1001" },
    { discordId: "1002", username: "grace", globalName: "Grace", feedToken: "t-1002" },
  ]);
  // A live session needs Discord tokens behind it (src/console/session.ts).
  await db(env)
    .insert(schema.discordTokens)
    .values(
      ["1001", "1002"].map((userId) => ({ userId, accessToken: "at", refreshToken: "rt", expiresAt: Math.floor(Date.now() / 1000) + 86_400 })),
    );
  await db(env).insert(schema.circles).values([
    { id: "second", name: "Second", slug: "second", ownerUserId: "1001" },
    { id: "third", name: "Third", slug: "third" },
    { id: "fourth", name: "Fourth", slug: "fourth" },
  ]);
  await setSetting(env, SETTING_KEYS.timezone, "America/New_York", "second");
  await db(env).insert(schema.circleOrganisers).values({ circleId: "third", userId: "1002" });
  await db(env)
    .insert(schema.campaigns)
    .values({ id: "far", name: "Far", kind: "run", state: "RUNNING", circleId: "fourth" });
  await db(env).insert(schema.campaignMembers).values({ campaignId: "far", userId: "1002", role: "player" });
});

afterEach(async () => {
  globalThis.fetch = realFetch;
  await wipe();
});

describe("GET /api/v1/me", () => {
  it("refuses somebody not signed in, in the one error shape", async () => {
    const res = await get("/me");
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: { code: "unauthenticated", message: expect.any(String) } });
  });

  it("refuses a cookie whose person Kith no longer has", async () => {
    const res = await get("/me", await as("9999"));
    expect(res.status).toBe(401);
  });

  it("answers a player who runs nothing, past the organiser gate", async () => {
    const res = await get("/me", await as("1002"));
    expect(res.status).toBe(200);
    const me = (await res.json()) as { user: { id: string; name: string }; circles: { id: string; role: string }[] };
    expect(me.user).toMatchObject({ id: "1002", name: "Grace" });
    expect(me.circles.map((c) => [c.id, c.role])).toEqual([
      ["fourth", "member"],
      [FIRST_CIRCLE_ID, "member"],
      ["third", "organiser"],
    ]);
  });

  it("names each circle's role and clock, and leaves out circles with no tie", async () => {
    roles["1001"] = [ORGANISER_ROLE];
    const me = (await (await get("/me", await as("1001"))).json()) as {
      circles: { id: string; role: string; timezone: string }[];
    };
    expect(me.circles).toEqual([
      { id: FIRST_CIRCLE_ID, name: expect.any(String), slug: expect.any(String), timezone: "Europe/London", role: "organiser" },
      { id: "second", name: "Second", slug: "second", timezone: "America/New_York", role: "owner" },
    ]);
  });

  it("reads a Discord failure as member, not a broken answer", async () => {
    globalThis.fetch = (async () => new Response("down", { status: 500 })) as typeof fetch;
    const res = await get("/me", await as("1002"));
    expect(res.status).toBe(200);
    const me = (await res.json()) as { circles: { id: string; role: string }[] };
    expect(me.circles.find((c) => c.id === FIRST_CIRCLE_ID)?.role).toBe("member");
  });
});

describe("GET /api/v1/circles/{id}", () => {
  it("answers one of yours", async () => {
    const res = await get("/circles/second", await as("1001"));
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ id: "second", role: "owner" });
  });

  it("answers somebody else's circle as it answers no circle", async () => {
    for (const id of ["third", "nowhere"]) {
      const res = await get(`/circles/${id}`, await as("1001"));
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: { code: "not_found", message: "No such circle." } });
    }
  });

  it("refuses somebody not signed in", async () => {
    expect((await get("/circles/second")).status).toBe(401);
  });
});

describe("GET /api/v1/openapi.json", () => {
  it("describes every route, from their schemas", async () => {
    const res = await get("/openapi.json");
    expect(res.status).toBe(200);
    const doc = (await res.json()) as { openapi: string; paths: Record<string, unknown>; components: { schemas: Record<string, unknown> } };
    expect(doc.openapi).toBe("3.1.0");
    expect(Object.keys(doc.paths).sort()).toEqual([
      "/agenda",
      "/campaigns",
      "/campaigns/{id}",
      "/campaigns/{id}/interest",
      "/campaigns/{id}/roster",
      "/campaigns/{id}/sessions",
      "/campaigns/{id}/signup",
      "/circles/{id}",
      "/copy",
      "/directory/campaigns",
      "/game-days",
      "/game-days/{id}",
      "/game-days/{id}/interest",
      "/game-days/{id}/seat",
      "/games",
      "/homes",
      "/homes/{slug}",
      "/homes/{slug}/character",
      "/homes/{slug}/stop",
      "/homes/{slug}/suggestions",
      "/listings",
      "/listings/{kind}/{id}",
      "/me",
      "/me/agenda",
      "/polls/{id}",
      "/polls/{id}/response",
      "/session",
      "/sessions/{id}",
      "/sessions/{id}/rsvp",
      "/sessions/{id}/title",
      "/tables/{kind}/{id}",
      "/tables/{kind}/{id}/pages/{slug}",
      "/views",
    ]);
    expect(Object.keys(doc.components.schemas)).toEqual(expect.arrayContaining(["Me", "Circle", "Person", "Error"]));
  });
});

describe("anything else under /api/v1", () => {
  it("answers a JSON 404, not the site's page, signed in or not", async () => {
    for (const cookie of [undefined, await as("1002")]) {
      for (const path of ["/nope", "/nope/deeper", ""]) {
        const res = await get(path, cookie);
        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({ error: { code: "not_found", message: "No such route." } });
      }
    }
  });

  it("answers a wrong method on a real route the same way", async () => {
    for (const method of ["POST", "PATCH", "DELETE", "OPTIONS"]) {
      const res = await app.fetch(new Request("https://kith.test/api/v1/me", { method }), v1Env());
      expect(res.status).toBe(404);
    }
    expect((await app.fetch(new Request("https://kith.test/api/v1/sessions/x/rsvp", { method: "POST" }), v1Env())).status).toBe(404);
  });

  it("answers a failure inside Kith in the one shape", async () => {
    const cookie = await as("1002");
    await env.DB.prepare("ALTER TABLE circles RENAME TO circles_away").run();
    try {
      const res = await get("/me", cookie);
      expect(res.status).toBe(500);
      expect(await res.json()).toEqual({ error: { code: "internal", message: expect.any(String) } });
    } finally {
      await env.DB.prepare("ALTER TABLE circles_away RENAME TO circles").run();
    }
  });
});

describe("a cookie whose person is gone", () => {
  it("is refused by /circles/{id} as /me refuses it", async () => {
    const cookie = await as("1002");
    await env.DB.prepare("DELETE FROM campaign_members WHERE user_id = '1002'").run();
    await env.DB.prepare("DELETE FROM circle_organisers WHERE user_id = '1002'").run();
    await env.DB.prepare("DELETE FROM users WHERE discord_id = '1002'").run();
    expect((await get("/me", cookie)).status).toBe(401);
    expect((await get(`/circles/${FIRST_CIRCLE_ID}`, cookie)).status).toBe(401);
  });
});

describe("campaigns and sessions", () => {
  const later = Math.floor(Date.now() / 1000) + 7 * 86_400;
  const earlier = Math.floor(Date.now() / 1000) - 7 * 86_400;

  beforeEach(async () => {
    await db(env).insert(schema.users).values({ discordId: "1003", username: "rowan", globalName: "Rowan", feedToken: "t-1003" });
    await db(env)
      .insert(schema.discordTokens)
      .values({ userId: "1003", accessToken: "at", refreshToken: "rt", expiresAt: Math.floor(Date.now() / 1000) + 86_400 });
    await db(env).insert(schema.campaigns).values([
      { id: "umbra", name: "Umbra", kind: "run", state: "RUNNING", visibility: "public", circleId: FIRST_CIRCLE_ID },
      { id: "quiet", name: "Quiet", kind: "run", state: "RUNNING", visibility: "members", circleId: FIRST_CIRCLE_ID },
      { id: "trial", name: "Trial", kind: "run", state: "RUNNING", visibility: "public", staging: 1, circleId: FIRST_CIRCLE_ID },
    ]);
    await db(env).insert(schema.campaignMembers).values([
      { campaignId: "umbra", userId: "1001", role: "gm", characterName: null },
      { campaignId: "umbra", userId: "1003", role: "player", characterName: "Wren" },
      { campaignId: "quiet", userId: "1003", role: "player" },
      { campaignId: "trial", userId: "1003", role: "player" },
    ]);
    await db(env).insert(schema.sessions).values([
      { id: "u-next", kind: "campaign_session", campaignId: "umbra", startsAt: later, endsAt: later + 3600 },
      { id: "u-past", kind: "campaign_session", campaignId: "umbra", number: 1, title: "The fog", state: "PLAYED", startsAt: earlier, endsAt: earlier + 3600 },
      { id: "q-next", kind: "campaign_session", campaignId: "quiet", startsAt: later, endsAt: later + 3600 },
      { id: "t-next", kind: "campaign_session", campaignId: "trial", startsAt: later, endsAt: later + 3600 },
    ]);
    await db(env).insert(schema.attendance).values([
      { sessionId: "u-next", userId: "1003", intent: "out" },
      { sessionId: "u-next", userId: "1001", intent: "in" },
    ]);
  });

  it("lists only your own tables, with your seat", async () => {
    const res = await get("/campaigns", await as("1003"));
    const { campaigns } = (await res.json()) as { campaigns: { id: string; role: string; circleId: string }[] };
    expect(campaigns.map((c) => [c.id, c.role, c.circleId]).sort()).toEqual([
      ["quiet", "player", FIRST_CIRCLE_ID],
      ["umbra", "player", FIRST_CIRCLE_ID],
    ]);
    expect((await get("/campaigns")).status).toBe(401);
  });

  it("answers your agenda with your own answer on each", async () => {
    const res = await get("/me/agenda", await as("1003"));
    expect(res.status).toBe(200);
    const agenda = (await res.json()) as { rows: { sessionId: string; myIntent: string | null; mine: boolean }[] };
    expect(agenda.rows.map((r) => [r.sessionId, r.myIntent, r.mine]).sort()).toEqual([
      ["q-next", null, true],
      ["u-next", "out", true],
    ]);
  });

  it("shows a public campaign to anybody, and a members-only one only to its table", async () => {
    expect((await get("/campaigns/umbra")).status).toBe(200);
    expect((await get("/campaigns/quiet")).status).toBe(404);
    expect((await get("/campaigns/quiet", await as("1002"))).status).toBe(404);
    const quiet = (await (await get("/campaigns/quiet", await as("1003"))).json()) as { id: string; member: boolean; listing: { name: string } };
    expect(quiet).toMatchObject({ id: "quiet", member: true, listing: { name: "Quiet" } });
  });

  it("keeps a test game to whoever runs its circle", async () => {
    expect((await get("/campaigns/trial", await as("1003"))).status).toBe(404);
    roles["1002"] = [ORGANISER_ROLE];
    expect((await get("/campaigns/trial", await as("1002"))).status).toBe(200);
  });

  it("answers no campaign for a board game's slug", async () => {
    expect((await get("/campaigns/nowhere", await as("1003"))).status).toBe(404);
  });

  it("shows the roster's people to the table and only its characters to everybody else", async () => {
    const outside = (await (await get("/campaigns/umbra/roster")).json()) as { roster: { person: unknown; character: string | null; role: string }[] };
    const player = outside.roster.find((s) => s.role === "player");
    expect(player).toMatchObject({ person: null, character: "Wren" });

    const inside = (await (await get("/campaigns/umbra/roster", await as("1003"))).json()) as { roster: { person: { id: string } | null; mine: boolean }[] };
    expect(inside.roster.find((s) => s.mine)?.person?.id).toBe("1003");
  });

  it("answers what is coming to anybody who can see it, and what was played only when signed in", async () => {
    const anon = (await (await get("/campaigns/umbra/sessions")).json()) as { upcoming: { sessionId: string }[]; past: unknown[] };
    expect(anon.upcoming.map((r) => r.sessionId)).toEqual(["u-next"]);
    expect(anon.past).toEqual([]);
    const signedIn = (await (await get("/campaigns/umbra/sessions", await as("1002"))).json()) as { past: { sessionId: string; title: string }[] };
    expect(signedIn.past).toEqual([{ sessionId: "u-past", number: 1, startsAt: earlier, title: "The fog" }]);
  });

  it("answers a session's attendance to its table and its organisers, and nobody else", async () => {
    const res = await get("/sessions/u-next", await as("1003"));
    expect(res.status).toBe(200);
    const session = (await res.json()) as { campaignId: string; attendance: { person: { id: string }; intent: string }[] };
    expect(session.campaignId).toBe("umbra");
    expect(session.attendance.map((a) => [a.person.id, a.intent]).sort()).toEqual([
      ["1001", "in"],
      ["1003", "out"],
    ]);

    expect((await get("/sessions/u-next", await as("1002"))).status).toBe(404);
    expect((await get("/sessions/u-next")).status).toBe(401);
    roles["1002"] = [ORGANISER_ROLE];
    forgetOrganisers();
    expect((await get("/sessions/u-next", await as("1002"))).status).toBe(200);
    expect((await get("/sessions/missing", await as("1002"))).status).toBe(404);
  });

  it("keeps a test campaign out of a player's list and agenda, and in its organiser's", async () => {
    const ids = async (path: string, key: "campaigns" | "rows", field: "id" | "sessionId") =>
      ((await (await get(path, await as("1003"))).json()) as Record<string, Record<string, string>[]>)[key]!.map((r) => r[field]);
    expect(await ids("/campaigns", "campaigns", "id")).not.toContain("trial");
    expect(await ids("/me/agenda", "rows", "sessionId")).not.toContain("t-next");

    roles["1003"] = [ORGANISER_ROLE];
    forgetOrganisers();
    expect(await ids("/campaigns", "campaigns", "id")).toContain("trial");
    expect(await ids("/me/agenda", "rows", "sessionId")).toContain("t-next");
  });

  it("never says who is holding a session up", async () => {
    const anon = (await (await get("/campaigns/umbra/sessions")).json()) as { upcoming: { quorum: Record<string, unknown> }[] };
    expect(anon.upcoming[0]!.quorum).not.toHaveProperty("vetoes");
  });

  it("keeps a session's answers from somebody only interested in its table", async () => {
    await db(env).insert(schema.signups).values({ targetType: "campaign_forming", targetId: "umbra", userId: "1002", state: "interested" });
    expect((await get("/sessions/u-next", await as("1002"))).status).toBe(404);
  });

  it("takes an answer from somebody at the table, through the same lock as the buttons", async () => {
    const res = await put("/sessions/u-next/rsvp", { intent: "in", note: "  running   late " }, await as("1003"));
    expect(res.status).toBe(200);
    const { intent, session } = (await res.json()) as { intent: string; session: { attendance: { person: { id: string }; intent: string }[] } };
    expect(intent).toBe("in");
    expect(session.attendance.find((a) => a.person.id === "1003")?.intent).toBe("in");
    const row = await env.DB.prepare("SELECT note FROM attendance WHERE session_id = 'u-next' AND user_id = '1003'").first<{ note: string }>();
    expect(row?.note).toBe("running late");
  });

  it("refuses an answer from anybody else, and anything that isn't one", async () => {
    expect((await put("/sessions/u-next/rsvp", { intent: "in" }, await as("1002"))).status).toBe(404);
    expect((await put("/sessions/nope/rsvp", { intent: "in" }, await as("1003"))).status).toBe(404);
    expect((await put("/sessions/u-next/rsvp", { intent: "in" })).status).toBe(401);
    const bad = await put("/sessions/u-next/rsvp", { intent: "perhaps" }, await as("1003"));
    expect(bad.status).toBe(400);
    expect(((await bad.json()) as { error: { code: string } }).error.code).toBe("invalid");
    expect((await put("/sessions/u-next/rsvp", "intent=in", await as("1003"), { "content-type": "application/x-www-form-urlencoded" })).status).toBe(415);
    expect((await put("/sessions/u-next/rsvp", { intent: "in" }, await as("1003"), { origin: "https://evil.test" })).status).toBe(403);
    expect((await put("/sessions/u-past/rsvp", { intent: "in" }, await as("1003"))).status).toBe(409);
  });

  it("answers nothing a hub type carries beyond the contract", async () => {
    const campaign = (await (await get("/campaigns/umbra", await as("1003"))).json()) as Record<string, unknown>;
    expect(Object.keys(campaign).sort()).toEqual(["calendarUrl", "canEdit", "canName", "id", "links", "listing", "member", "pages"]);
  });
});

describe("game days and polls", () => {
  const later = Math.floor(Date.now() / 1000) + 7 * 86_400;

  beforeEach(async () => {
    await db(env).insert(schema.games).values([
      { id: "arcs", name: "Arcs", category: "board", maxPlayers: 4, circleId: FIRST_CIRCLE_ID },
      { id: "proto", name: "Proto", category: "board", staging: 1, circleId: FIRST_CIRCLE_ID },
    ]);
    await db(env).insert(schema.gameDays).values([
      { id: "arcs-day", kind: "single", gameId: "arcs", state: "SEATING", visibility: "public", startsAt: later, endsAt: later + 3600, capacity: 4, circleId: FIRST_CIRCLE_ID },
      { id: "proto-day", kind: "single", gameId: "proto", state: "SEATING", visibility: "public", startsAt: later, endsAt: later + 3600, circleId: FIRST_CIRCLE_ID },
      { id: "gone-day", kind: "single", gameId: "arcs", state: "CANCELLED", visibility: "public", startsAt: later, endsAt: later + 3600, circleId: FIRST_CIRCLE_ID },
    ]);
    await db(env).insert(schema.signups).values({ targetType: "game_day", targetId: "arcs-day", userId: "1001", state: "in", characterName: "Blue" });
    await db(env).insert(schema.campaigns).values({ id: "umbra", name: "Umbra", kind: "run", state: "RUNNING", visibility: "public", circleId: FIRST_CIRCLE_ID });
    await db(env).insert(schema.campaignMembers).values({ campaignId: "umbra", userId: "1001", role: "player" });
    await db(env).insert(schema.datePolls).values([
      { id: "p-camp", campaignId: "umbra", circleId: FIRST_CIRCLE_ID },
      { id: "p-game", gameId: "arcs", circleId: FIRST_CIRCLE_ID },
      { id: "p-proto", gameId: "proto", circleId: FIRST_CIRCLE_ID },
      { id: "p-multi", gameDayKind: "multi", circleId: FIRST_CIRCLE_ID },
      { id: "p-orphan", circleId: FIRST_CIRCLE_ID },
      { id: "p-away", gameId: "arcs", circleId: "fourth" },
    ]);
    await db(env).insert(schema.pollDates).values([
      { id: "pd1", pollId: "p-camp", startsAt: later, endsAt: later + 3600 },
      { id: "pd2", pollId: "p-camp", startsAt: later + 86_400, endsAt: later + 90_000 },
      { id: "pg1", pollId: "p-game", startsAt: later, endsAt: later + 3600 },
    ]);
    await db(env).insert(schema.pollResponses).values([
      { pollDateId: "pd1", userId: "1001", available: 1 },
      { pollDateId: "pg1", userId: "1002", available: 1 },
    ]);
  });

  it("seats somebody at a day and gives it back", async () => {
    const taken = await put("/game-days/arcs-day/seat", { action: "seat" }, await as("1002"));
    expect(taken.status).toBe(200);
    const { day } = (await taken.json()) as { day: { listing: { mine: string | null; taken: number }; seats: { mine: boolean }[] } };
    expect(day.listing).toMatchObject({ mine: "in", taken: 2 });
    expect(day.seats.filter((seat) => seat.mine)).toHaveLength(1);

    const left = (await (await put("/game-days/arcs-day/seat", { action: "out" }, await as("1002"))).json()) as { day: { listing: { mine: string | null } } };
    expect(left.day.listing.mine).toBeNull();
    // A body that is not JSON at all is the caller's mistake.
    const garbled = await put("/game-days/arcs-day/seat", "{not json", await as("1002"));
    expect(garbled.status).toBe(400);
    expect(await garbled.json()).toMatchObject({ error: { code: "invalid" } });
    expect((await put("/game-days/proto-day/seat", { action: "seat" }, await as("1002"))).status).toBe(404);
    expect((await put("/game-days/arcs-day/seat", { action: "sit" }, await as("1002"))).status).toBe(400);
  });

  it("takes a player's dates all at once, and nobody else's", async () => {
    const res = await put("/polls/p-camp/response", { dates: ["pd2", "not-a-date"] }, await as("1001"));
    expect(res.status).toBe(200);
    const poll = (await res.json()) as { dates: { id: string; mine: boolean | null }[] };
    expect(poll.dates.map((d) => [d.id, d.mine])).toEqual([
      ["pd1", false],
      ["pd2", true],
    ]);
    expect((await put("/polls/p-camp/response", { dates: [] }, await as("1002"))).status).toBe(404);
    // An organiser who isn't playing reads the campaign's poll but doesn't answer it.
    roles["1002"] = [ORGANISER_ROLE];
    forgetOrganisers();
    expect((await get("/polls/p-camp", await as("1002"))).status).toBe(200);
    expect((await put("/polls/p-camp/response", { dates: ["pd1"] }, await as("1002"))).status).toBe(404);
    await env.DB.prepare("UPDATE date_polls SET status = 'closed' WHERE id = 'p-camp'").run();
    expect((await put("/polls/p-camp/response", { dates: ["pd1"] }, await as("1001"))).status).toBe(409);
  });

  it("lists the days to come that you can see, not a cancelled one or a test", async () => {
    const res = await get("/game-days");
    expect(res.status).toBe(200);
    const { gameDays } = (await res.json()) as { gameDays: { id: string }[] };
    expect(gameDays.map((d) => d.id)).toEqual(["arcs-day"]);
  });

  it("shows a day's seats, with people only for those at it", async () => {
    const outside = (await (await get("/game-days/arcs-day")).json()) as { seats: { person: unknown; character: string }[] };
    expect(outside.seats).toEqual([expect.objectContaining({ person: null, character: "Blue" })]);
    const inside = (await (await get("/game-days/arcs-day", await as("1001"))).json()) as { seats: { person: { id: string }; mine: boolean }[] };
    expect(inside.seats[0]).toMatchObject({ person: { id: "1001" }, mine: true });
    expect((await get("/game-days/proto-day", await as("1001"))).status).toBe(404);
    expect((await get("/game-days/nope")).status).toBe(404);
  });

  it("names who can make a campaign's dates only to its table, and counts them for anybody", async () => {
    const outside = (await (await get("/polls/p-camp", await as("1002"))).json()) as { dates: { id: string; available: number; people: unknown; mine: unknown }[] };
    expect(outside.dates.map((d) => [d.id, d.available, d.people, d.mine])).toEqual([
      ["pd1", 1, null, null],
      ["pd2", 0, null, null],
    ]);
    const inside = (await (await get("/polls/p-camp", await as("1001"))).json()) as { dates: { people: { id: string }[]; mine: boolean }[] };
    expect(inside.dates.map((d) => [d.people.map((p) => p.id), d.mine])).toEqual([
      [["1001"], true],
      [[], false],
    ]);
  });

  it("keeps a game day's poll to its circle, and names its people to each other", async () => {
    expect((await get("/polls/p-game")).status).toBe(404);
    expect((await get("/polls/p-multi", await as("1001"))).status).toBe(200);
    // 1001 has no tie to the fourth circle; 1002 sits at a table in it.
    expect((await get("/polls/p-away", await as("1001"))).status).toBe(404);
    expect((await get("/polls/p-away", await as("1002"))).status).toBe(200);
    const signedIn = (await (await get("/polls/p-game", await as("1001"))).json()) as { dates: { people: { id: string }[] }[] };
    expect(signedIn.dates[0]!.people.map((p) => p.id)).toEqual(["1002"]);

    expect((await get("/polls/p-proto", await as("1001"))).status).toBe(404);
    expect((await get("/polls/p-orphan", await as("1001"))).status).toBe(404);
    roles["1001"] = [ORGANISER_ROLE];
    forgetOrganisers();
    expect((await get("/polls/p-proto", await as("1001"))).status).toBe(200);
    expect((await get("/polls/p-orphan", await as("1001"))).status).toBe(200);
    expect((await get("/polls/nope")).status).toBe(404);
  });
});
