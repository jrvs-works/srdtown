import { and, asc, eq, gte, inArray, ne } from "drizzle-orm";
import type { z } from "@hono/zod-openapi";
import type { Env } from "../../env.ts";
import { db, schema } from "../../db/index.ts";
import { circleOf } from "../../circles/index.ts";
import { daySeats } from "../../hub/home-base.ts";
import { listingFor } from "../../hub/listings.ts";
import { isPlayingIn } from "../../hub/membership.ts";
import { personFrom } from "../../hub/people.ts";
import { viewerIn } from "./viewer.ts";
import { circleIdsOf } from "./me.ts";
import { GameDay, Poll } from "./schemas.ts";

/** Enough days for any calendar a person keeps, without one answer growing forever. */
const DAY_LIMIT = 100;

/**
 * The game days still to come that this viewer may see, soonest first. Each
 * goes through `listingFor`, as the site's pages do, read as the viewer in the
 * day's own circle.
 */
export async function gameDaysOf(
  env: Env,
  userId: string | undefined,
  now: Date,
): Promise<z.infer<typeof GameDay>[]> {
  const nowUnix = Math.floor(now.getTime() / 1000);
  const rows = await db(env)
    .select({ id: schema.gameDays.id, circleId: schema.gameDays.circleId })
    .from(schema.gameDays)
    .where(and(gte(schema.gameDays.endsAt, nowUnix), ne(schema.gameDays.state, "CANCELLED")))
    .orderBy(asc(schema.gameDays.startsAt))
    // Scanned rows are capped too, so a circle full of days nobody may see
    // can't make one anonymous request do unbounded work.
    .limit(DAY_LIMIT * 5)
    .all();
  const days: z.infer<typeof GameDay>[] = [];
  for (const row of rows) {
    if (days.length >= DAY_LIMIT) break;
    const day = await dayFor(env, row.id, circleOf(row), userId);
    if (day) days.push(day);
  }
  return days;
}

/** One game day, or undefined when it isn't there or this viewer may not see it. */
export async function gameDayOf(env: Env, id: string, userId: string | undefined): Promise<z.infer<typeof GameDay> | undefined> {
  const row = await db(env)
    .select({ circleId: schema.gameDays.circleId })
    .from(schema.gameDays)
    .where(eq(schema.gameDays.id, id))
    .get();
  return row ? dayFor(env, id, circleOf(row), userId) : undefined;
}

async function dayFor(env: Env, id: string, circleId: string, userId: string | undefined) {
  const viewer = await viewerIn(env, userId, circleId);
  const listing = await listingFor(env, "game-day", id, viewer);
  if (!listing) return undefined;
  return GameDay.parse({ id, circleId, listing, seats: await daySeats(env, listing, viewer) });
}

/**
 * Whether this viewer may see the poll, whether they are among those it names,
 * and whether it is theirs to answer. Undefined: they may not see it. A write
 * passes `viewerFor` that asks Discord afresh (`freshViewerIn`): the cached
 * flag only decides what a page shows.
 */
export async function pollAccess(
  env: Env,
  id: string,
  userId: string | undefined,
  viewerFor: typeof viewerIn = viewerIn,
): Promise<
  { poll: typeof schema.datePolls.$inferSelect; circleId: string; named: boolean; answers: boolean } | undefined
> {
  const d = db(env);
  const poll = await d.select().from(schema.datePolls).where(eq(schema.datePolls.id, id)).get();
  if (!poll) return undefined;
  const circleId = circleOf(poll);
  const viewer = await viewerFor(env, userId, circleId);

  if (poll.campaignId) {
    if (!(await listingFor(env, "campaign", poll.campaignId, viewer))) return undefined;
    // A campaign's poll asks its players, and only them: an organiser who
    // isn't playing reads it but doesn't tip it.
    const playing = await isPlayingIn(env, "campaign", poll.campaignId, userId);
    return { poll, circleId, named: viewer.organiser || playing, answers: playing };
  }
  if (viewer.organiser) return { poll, circleId, named: true, answers: true };
  const game = poll.gameId
    ? await d.select({ staging: schema.games.staging }).from(schema.games).where(eq(schema.games.id, poll.gameId)).get()
    : undefined;
  const forTheServer = game ? game.staging !== 1 : poll.gameId === null && poll.gameDayKind === "multi";
  if (!forTheServer || !userId || !(await circleIdsOf(env, userId)).includes(circleId)) return undefined;
  return { poll, circleId, named: true, answers: true };
}

/**
 * One date poll: its dates, how many can make each, and the viewer's own
 * answers. A campaign's poll is for whoever can see the campaign, and names who
 * can make each date only to the people playing at it and its organisers. A
 * poll for a game day (a game's, or a multi-table day's) was asked of the
 * circle's whole server, so it is for the people in that circle, and names
 * them to each other; a test game's poll, or one whose game is gone, is the
 * organisers'.
 *
 * Only a yes is stored (`poll_responses`): somebody who answered and left a
 * date unpicked can't make it, and somebody with no row at all hasn't said.
 */
export async function pollOf(env: Env, id: string, userId: string | undefined): Promise<z.infer<typeof Poll> | undefined> {
  const access = await pollAccess(env, id, userId);
  if (!access) return undefined;
  const { poll, circleId, named } = access;
  const d = db(env);

  const dates = await d
    .select()
    .from(schema.pollDates)
    .where(eq(schema.pollDates.pollId, id))
    .orderBy(asc(schema.pollDates.startsAt), asc(schema.pollDates.id))
    .all();
  const responses = dates.length
    ? await d
        .select({ dateId: schema.pollResponses.pollDateId, user: schema.users })
        .from(schema.pollResponses)
        .innerJoin(schema.users, eq(schema.pollResponses.userId, schema.users.discordId))
        .where(inArray(schema.pollResponses.pollDateId, dates.map((date) => date.id)))
        .all()
    : [];
  const answered = userId !== undefined && responses.some((r) => r.user.discordId === userId);

  return Poll.parse({
    id: poll.id,
    circleId,
    campaignId: poll.campaignId,
    gameId: poll.gameId,
    status: poll.status,
    closesAt: poll.closesAt,
    dates: dates.map((date) => {
      const yes = responses.filter((r) => r.dateId === date.id);
      return {
        id: date.id,
        startsAt: date.startsAt,
        endsAt: date.endsAt,
        outcome: date.outcome,
        available: yes.length,
        people: named ? yes.map((r) => personFrom(r.user)) : null,
        mine: answered ? yes.some((r) => r.user.discordId === userId) : null,
      };
    }),
  });
}
