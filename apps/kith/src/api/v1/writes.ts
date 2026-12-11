import { and, eq } from "drizzle-orm";
import type { Env } from "../../env.ts";
import { db, schema } from "../../db/index.ts";
import type { InteractionUser } from "../../discord/types.ts";
import { listingFor, type Listing } from "../../hub/listings.ts";
import type { Viewer } from "../../hub/visibility.ts";
import { atTheDoor, checkLater, isProvisional } from "../../hub/server-door.ts";
import { loadProjectionTarget } from "../../projection/target.ts";
import { takesIntent } from "../../sessions/lifecycle.ts";
import { campaignTarget, dayTarget, track } from "../../obs/funnel.ts";
import { joinForming, leaveForming, type FormingOutcome } from "../../campaigns/forming-signup.ts";
import { rearm } from "../../jobs/arm.ts";
import { roleJob } from "../../hub/game-role.ts";
import { answerPoll } from "../../polls/respond.ts";
import { pollAccess } from "./days-polls.ts";
import { freshViewerIn } from "./viewer.ts";

/**
 * The writes a player makes with a button, as one set of functions every door
 * calls: the site's `/api/hub`, `/v1`, and later the gateway and the bearer
 * door. Each goes through the same Durable Object lock its Discord button
 * does, so a click here and a click there can't both take the last seat, and
 * the click that crosses quorum confirms the session as a click in Discord
 * would. They answer an outcome, never a response: each door says it its own way.
 */

/** Why a write was refused, for the door to put into words and a status. */
export type Refused =
  | { refused: "unknown"; message: string }
  | { refused: "not-yours"; message: string }
  | { refused: "closed"; message: string }
  | { refused: "door"; message: string };

/** A signed-in person as the locks take them. Undefined when Kith has no row for them. */
export async function actorOf(env: Env, userId: string): Promise<InteractionUser | undefined> {
  const user = await db(env).select().from(schema.users).where(eq(schema.users.discordId, userId)).get();
  return user ? { id: user.discordId, username: user.username ?? user.discordId, global_name: user.globalName } : undefined;
}

/**
 * In, out or maybe on one session, and optionally a note beside it ("" takes
 * the note off). For the people at its table only.
 */
export async function answerSession(
  env: Env,
  sessionId: string,
  actor: InteractionUser,
  intent: "in" | "out" | "maybe",
  note?: string,
): Promise<{ ok: true } | Refused> {
  const target = await loadProjectionTarget(env, sessionId);
  if (!target) return { refused: "unknown", message: "Kith does not know that session." };
  if (!(await atTable(env, target, actor.id))) {
    return { refused: "not-yours", message: "That is for the people at that table." };
  }
  if (!takesIntent(target.session)) return { refused: "closed", message: "That session has stopped taking answers." };

  const lock = env.SESSION_LOCK.get(env.SESSION_LOCK.idFromName(sessionId));
  await lock.setIntent({ sessionId, actor, intent });
  // Two writes, not one: the answer stands even if the note after it fails,
  // as it would if the two buttons were pressed one after the other.
  if (note !== undefined) await lock.setNote({ sessionId, actor, note });
  return { ok: true };
}

/**
 * A seat at a game day: take one (`seat`), queue (`waitlist`), say you're
 * interested, or give it back (`out`). Somebody not in the Kith server is
 * asked about and their signup held for them; only a "not this time" refuses.
 * The door is still the home circle's server (`src/hub/server-door.ts`): a
 * door per circle comes with the dashboard (phase 11). The caller passes a
 * viewer asked afresh (`freshViewerIn`), since this is a write.
 */
export async function seatAtDay(
  env: Env,
  gameDayId: string,
  actor: InteractionUser,
  action: "seat" | "waitlist" | "interested" | "out",
  viewer: Viewer,
): Promise<{ ok: true; listing: Listing | undefined } | Refused> {
  const listing = await listingFor(env, "game-day", gameDayId, viewer);
  if (!listing) return { refused: "unknown", message: "Kith has no listing here, or it is not public." };
  if (!listing.open) return { refused: "closed", message: "Seating for that day is closed." };
  if (action !== "out") {
    const refused = await doorRefusal(env, actor.id);
    if (refused) return refused;
  }

  const lock = env.SESSION_LOCK.get(env.SESSION_LOCK.idFromName(gameDayId));
  if (action === "out") await lock.leaveSeat({ gameDayId, actor });
  else {
    const before = await daySignup(env, gameDayId, actor.id);
    await lock.takeSeat({ gameDayId, actor, prefer: action });
    const after = await daySignup(env, gameDayId, actor.id);
    // Only a signup that wasn't there before: a repeat click is not another.
    if (after && after !== "out" && (!before || before === "out")) {
      await track(env, "signup.made", { userId: actor.id, target: dayTarget(gameDayId), detail: after });
    }
  }
  return { ok: true, listing: await listingFor(env, "game-day", gameDayId, viewer) };
}

/**
 * Sign up to a campaign still forming: a seat (`seat`; on a full table that is
 * the waitlist), the waitlist, Interested, or out again. A newly signed-up
 * player who is in the server is given the game's role; one waiting at the
 * door gets it when they arrive. A repeat click changes nothing and gives
 * nothing, so a role a GM took off stays off.
 */
export async function signUpForming(
  env: Env,
  campaignId: string,
  actor: InteractionUser,
  action: "seat" | "waitlist" | "interested" | "out",
  viewer: Viewer,
): Promise<{ ok: true; outcome: Exclude<FormingOutcome, "not-forming" | "no-such-campaign">; listing: Listing | undefined } | Refused> {
  // Visibility first: a campaign you cannot see is not one you can join.
  const listing = await listingFor(env, "campaign", campaignId, viewer);
  if (!listing) return { refused: "unknown", message: "Kith has no listing here, or it is not public." };
  if (action !== "out") {
    if (!listing.open) return { refused: "closed", message: "That campaign has stopped taking signups." };
    const refused = await doorRefusal(env, actor.id);
    if (refused) return refused;
  }
  const outcome =
    action === "out" ? await leaveForming(env, campaignId, actor.id) : await joinForming(env, campaignId, actor.id, action);
  if (outcome === "not-forming") return { refused: "closed", message: "That campaign has stopped taking signups." };
  if (outcome === "no-such-campaign") return { refused: "unknown", message: "Kith has no listing here, or it is not public." };
  const joined = outcome === "seated" || outcome === "waitlisted" || outcome === "interested";
  if (joined) {
    await track(env, "signup.made", { userId: actor.id, target: campaignTarget(campaignId), detail: outcome });
    if (!(await isProvisional(env, actor.id))) await rearm(db(env), [roleJob(actor.id, campaignId)]);
  }
  return { ok: true, outcome, listing: await listingFor(env, "campaign", campaignId, viewer) };
}

/**
 * The dates somebody can make on a poll, all of them at once: an empty list is
 * "none of these work". For the people the poll was asked of (`pollAccess`).
 * The Discord post re-renders on the next click there, as send-only allows.
 */
export async function answerDates(
  env: Env,
  pollId: string,
  actor: InteractionUser,
  pollDateIds: string[],
): Promise<{ ok: true } | Refused> {
  const access = await pollAccess(env, pollId, actor.id, freshViewerIn);
  if (!access?.answers) return { refused: "unknown", message: "Kith does not know that poll." };
  const answer = await answerPoll(env, pollId, actor, pollDateIds);
  if (!answer.ok) {
    return answer.reason === "closed"
      ? { refused: "closed", message: "That poll has stopped taking answers." }
      : { refused: "unknown", message: "Kith does not know that poll." };
  }
  return { ok: true };
}

/** "Not this time" at the server door, or nothing; Discord failing asks again later rather than refusing. */
export async function doorRefusal(env: Env, userId: string): Promise<Refused | undefined> {
  let standing;
  try {
    standing = await atTheDoor(env, userId);
  } catch (error) {
    // Discord being slow must not cost a member their seat. The signup goes
    // ahead, and a job asks again in a minute.
    console.warn("server membership check failed; checking again later", error);
    await checkLater(env, userId);
    return undefined;
  }
  if (standing === "declined") {
    return { refused: "door", message: "Kith can't sign you up here, because you haven't been let into the Kith server." };
  }
  return undefined;
}

async function daySignup(env: Env, gameDayId: string, userId: string): Promise<string | undefined> {
  const row = await db(env)
    .select({ state: schema.signups.state })
    .from(schema.signups)
    .where(
      and(
        eq(schema.signups.targetType, "game_day"),
        eq(schema.signups.targetId, gameDayId),
        eq(schema.signups.userId, userId),
      ),
    )
    .get();
  return row?.state;
}

/** On the roster of the session's campaign, or holding a seat at (or hosting) its game day. */
async function atTable(
  env: Env,
  target: NonNullable<Awaited<ReturnType<typeof loadProjectionTarget>>>,
  userId: string,
): Promise<boolean> {
  const d = db(env);
  if (target.campaign) {
    const member = await d
      .select({ userId: schema.campaignMembers.userId })
      .from(schema.campaignMembers)
      .where(and(eq(schema.campaignMembers.campaignId, target.campaign.id), eq(schema.campaignMembers.userId, userId)))
      .get();
    return member !== undefined;
  }
  if (target.gameDay) {
    if (target.gameDay.hostUserId === userId) return true;
    const seat = await d
      .select({ userId: schema.signups.userId })
      .from(schema.signups)
      .where(
        and(
          eq(schema.signups.targetType, "game_day"),
          eq(schema.signups.targetId, target.gameDay.id),
          eq(schema.signups.userId, userId),
          eq(schema.signups.state, "in"),
        ),
      )
      .get();
    return seat !== undefined;
  }
  return false;
}
