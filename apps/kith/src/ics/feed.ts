import { asc, eq, inArray } from "drizzle-orm";
import type { Env } from "../env.ts";
import { db, schema } from "../db/index.ts";
import { loadProjectionTarget } from "../projection/target.ts";
import { feedZone, icsEventFor } from "./event.ts";
import { serialise, type IcsEvent } from "./serialise.ts";
import { listingFor } from "../hub/listings.ts";

/**
 * What one person's feed contains.
 *
 * The token is the only credential these feeds accept — a calendar client cannot
 * log in, which is the whole reason `users.feed_token` has existed since phase 0.
 * Nothing on this path reads a cookie, and nothing on it writes.
 *
 * **An unknown token and an unauthorised campaign are the same answer.** Both
 * come back `undefined` here and both become an empty 404 above. Distinguishing
 * them would confirm which tokens are real to somebody trying them, which is the
 * one thing a credential in a URL must not do.
 */
export interface Feed {
  name: string;
  events: IcsEvent[];
}

export async function feedFor(
  env: Env,
  feedToken: string,
  campaignId?: string,
): Promise<Feed | undefined> {
  const holder = await db(env)
    .select({ discordId: schema.users.discordId })
    .from(schema.users)
    .where(eq(schema.users.feedToken, feedToken))
    .get();
  if (!holder) return undefined;

  const campaigns = await db(env)
    .select({ id: schema.campaignMembers.campaignId })
    .from(schema.campaignMembers)
    .where(eq(schema.campaignMembers.userId, holder.discordId))
    .all()
    .then((rows) => rows.map((row) => row.id));

  // One campaign's feed is for whoever the site would show the campaign to:
  // its roster, or anybody at all once it is public. Read as a plain member,
  // never an organiser: a token is not a session and carries no role.
  if (campaignId !== undefined && !campaigns.includes(campaignId)) {
    const listing = await listingFor(env, "campaign", campaignId, { userId: holder.discordId, organiser: false });
    if (!listing) return undefined;
  }

  const mine = campaignId === undefined ? campaigns : [campaignId];

  const sessionIds =
    mine.length > 0
      ? await db(env)
          .select({ id: schema.sessions.id })
          .from(schema.sessions)
          .where(inArray(schema.sessions.campaignId, mine))
          .orderBy(asc(schema.sessions.startsAt))
          .all()
          .then((rows) => rows.map((row) => row.id))
      : [];

  const events: IcsEvent[] = [];
  for (const id of sessionIds) {
    const target = await loadProjectionTarget(env, id);
    if (target) events.push(await icsEventFor(target));
  }

  return {
    name: campaignId === undefined ? "Kith" : `Kith — ${campaignId}`,
    events,
  };
}

/**
 * The whole response, text and headers.
 *
 * `private` on the cache header, not `public`: the token is in the path, so a
 * shared cache holding this response is a shared cache holding the credential.
 */
/**
 * A board game's feed (`/ics/<token>/game/<id>.ics`) listed its game days.
 * Game days are gone, but calendars already subscribed to one keep asking, so
 * a real token gets a valid, empty calendar under the game's name rather than
 * a 404 that some clients report as a broken subscription.
 */
export async function retiredGameFeedFor(env: Env, feedToken: string, gameId: string): Promise<Feed | undefined> {
  const holder = await db(env)
    .select({ discordId: schema.users.discordId })
    .from(schema.users)
    .where(eq(schema.users.feedToken, feedToken))
    .get();
  if (!holder) return undefined;
  const game = await db(env).select({ name: schema.games.name }).from(schema.games).where(eq(schema.games.id, gameId)).get();
  if (!game) return undefined;
  return { name: `Kith — ${game.name}`, events: [] };
}

export async function icsResponse(
  env: Env,
  feed: Feed,
  stampedAt: number,
): Promise<{ body: string; headers: Record<string, string> }> {
  const timeZone = await feedZone(env);
  return {
    body: serialise({ name: feed.name, timeZone, events: feed.events, stampedAt }),
    headers: {
      "content-type": "text/calendar; charset=utf-8",
      "cache-control": "private, max-age=900",
    },
  };
}
