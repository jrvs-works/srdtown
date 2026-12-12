import { env } from "cloudflare:test";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { db, schema } from "../src/db/index.ts";
import { SETTING_KEYS, setSetting } from "../src/db/settings.ts";
import { createApp } from "../src/http/app.ts";
import { InteractionType } from "../src/discord/types.ts";
import { fakeDiscord } from "./discord.ts";
import { openPollFromConsole } from "../src/console/polls.ts";
import { FIRST_CIRCLE_ID } from "../src/circles/index.ts";
import { resetSettings } from "./reset-settings.ts";

/**
 * A poll with no session. Kith runs campaigns only, so the one poll without a
 * session is a forming campaign's search for its slot; there is no game day for
 * a poll to go looking for on its own, from the console or from Discord.
 */
const realFetch = globalThis.fetch;
const discord = await fakeDiscord();
const app = createApp();
const ORGANISER_ROLE = "role-organiser";

const DATES = "2026-10-01 19:00\n2026-10-08 19:00";

async function game(id: string, name: string, minPlayers: number | null) {
  await db(env).insert(schema.games).values({ id, name, minPlayers, maxPlayers: 6 });
}

async function campaign(id: string, state: "FORMING" | "RUNNING") {
  await db(env)
    .insert(schema.campaigns)
    .values({ id, name: id, kind: "run", gameId: "blades", state, circleId: FIRST_CIRCLE_ID });
}

async function person(id: string) {
  await db(env)
    .insert(schema.users)
    .values({ discordId: id, username: id, feedToken: `t-${id}` })
    .onConflictDoNothing();
}

function polls() {
  return db(env).select().from(schema.datePolls).all();
}

function autocomplete(roles: string[]) {
  return discord.request({
    type: InteractionType.APPLICATION_COMMAND_AUTOCOMPLETE,
    data: { name: "reschedule", options: [{ name: "event", value: "", focused: true }] },
    member: { user: { id: "ada", username: "ada", global_name: null }, roles },
    guild_id: "g1",
  });
}

beforeEach(async () => {
  globalThis.fetch = (async () =>
    Response.json({ id: "msg-1", channel_id: "chan-1" })) as typeof fetch;

  for (const table of [
    "publications",
    "poll_responses",
    "poll_dates",
    "date_polls",
    "campaign_members",
    "jobs",
    "sessions",
    "campaigns",
    "games",
    "users",
    "settings", "circle_settings",
  ]) {
    await env.DB.prepare(`DELETE FROM ${table}`).run();
  }
  await resetSettings();
  await setSetting(env, SETTING_KEYS.guildId, "g1", FIRST_CIRCLE_ID);
  await setSetting(env, SETTING_KEYS.timezone, "Europe/London", FIRST_CIRCLE_ID);
  await setSetting(env, SETTING_KEYS.schedulingChannelId, "chan-scheduling", FIRST_CIRCLE_ID);
  await setSetting(env, SETTING_KEYS.organiserRoleId, ORGANISER_ROLE, FIRST_CIRCLE_ID);
  await person("ada");
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

describe("a poll with no session", () => {
  it("is refused when it names no campaign", async () => {
    await game("blades", "Blades in the Dark", 3);
    expect(await openPollFromConsole(env, { gameId: "blades", dates: DATES }, "ada")).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(await polls()).toEqual([]);
  });

  it("is refused for a campaign that is already running", async () => {
    await game("blades", "Blades in the Dark", 3);
    await campaign("umbra", "RUNNING");
    expect(await openPollFromConsole(env, { campaignId: "umbra", dates: DATES }, "ada")).toMatchObject({
      ok: false,
      status: 400,
    });
    expect(await polls()).toEqual([]);
  });

  it("opens for a forming campaign, which is looking for its slot", async () => {
    await game("blades", "Blades in the Dark", 3);
    await campaign("umbra", "FORMING");
    expect(
      await openPollFromConsole(env, { campaignId: "umbra", gameId: "blades", dates: DATES }, "ada"),
    ).toMatchObject({ ok: true });
    expect((await polls())[0]).toMatchObject({
      campaignId: "umbra",
      targetSessionId: null,
      winRule: "min_players",
      winThreshold: 3,
    });
  });

  it("is refused without dates", async () => {
    await game("blades", "Blades in the Dark", 3);
    await campaign("umbra", "FORMING");
    expect(await openPollFromConsole(env, { campaignId: "umbra" }, "ada")).toMatchObject({
      ok: false,
      status: 400,
    });
  });

  it("refuses a rule Kith does not have", async () => {
    await game("blades", "Blades in the Dark", 3);
    await campaign("umbra", "FORMING");
    expect(
      await openPollFromConsole(env, { campaignId: "umbra", dates: DATES, winRule: "vibes" }, "ada"),
    ).toMatchObject({ ok: false, status: 400 });
    expect(await polls()).toEqual([]);
  });
});

describe("the ways in", () => {
  it("keeps the console route behind the same gate as everything else", async () => {
    const res = await app.fetch(
      new Request("https://kith.test/api/polls", {
        method: "POST",
        body: JSON.stringify({ campaignId: "umbra", dates: DATES }),
      }),
      discord.env(env),
    );

    expect(res.status).toBe(401);
    expect(await polls()).toEqual([]);
  });

  it("offers no 'find a new day' choice in Discord, organiser or not", async () => {
    const values = async (res: Response) =>
      ((await res.json()) as { data: { choices: { value: string }[] } }).data.choices.map(
        (choice) => choice.value,
      );
    const withRole = await app.fetch(await autocomplete([ORGANISER_ROLE]), discord.env(env));
    expect(await values(withRole)).not.toContain("new-day");
  });

  it("treats the old sentinel as a session Kith does not know", async () => {
    const res = await app.fetch(
      await discord.request({
        type: InteractionType.APPLICATION_COMMAND,
        data: { name: "reschedule", options: [{ name: "event", value: "new-day" }] },
        member: { user: { id: "ada", username: "ada", global_name: null }, roles: [ORGANISER_ROLE] },
        guild_id: "g1",
      }),
      discord.env(env),
    );
    expect(((await res.json()) as { data: { content: string } }).data.content).toContain(
      "Kith does not know that session",
    );
  });
});
