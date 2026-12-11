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

async function wipe() {
  for (const table of ["signups", "campaign_members", "campaigns", "discord_tokens", "users"]) {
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
    expect(Object.keys(doc.paths).sort()).toEqual(["/circles/{id}", "/me"]);
    expect(Object.keys(doc.components.schemas)).toEqual(expect.arrayContaining(["Me", "Circle", "Person", "Error"]));
  });
});

describe("anything else under /api/v1", () => {
  it("answers a JSON 404, not the site's page, signed in or not", async () => {
    for (const cookie of [undefined, await as("1002")]) {
      for (const path of ["/campaigns", "/nope/deeper", ""]) {
        const res = await get(path, cookie);
        expect(res.status).toBe(404);
        expect(await res.json()).toEqual({ error: { code: "not_found", message: "No such route." } });
      }
    }
  });

  it("answers a wrong method on a real route the same way", async () => {
    const res = await app.fetch(new Request("https://kith.test/api/v1/me", { method: "POST" }), v1Env());
    expect(res.status).toBe(404);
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
