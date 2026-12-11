import { and, desc, eq, inArray } from "drizzle-orm";
import type { Env } from "../../env.ts";
import { db, schema } from "../../db/index.ts";
import { circleOf, circleOfCampaign, circleOfGameDay } from "../../circles/index.ts";
import { homeBase, type CampaignHome } from "../../hub/home-base.ts";
import { listingFor } from "../../hub/listings.ts";
import { isPlayingIn } from "../../hub/membership.ts";
import { agendaFor } from "../../hub/agenda.ts";
import { personFrom } from "../../hub/people.ts";
import { HOME_CIRCLE } from "../../circles/index.ts";
import { viewerIn } from "./viewer.ts";
import {
  Agenda,
  Campaign,
  CampaignSessions,
  CampaignSummary,
  Seat,
  Session,
} from "./schemas.ts";
import type { z } from "@hono/zod-openapi";

/**
 * The reads behind `/v1`'s campaigns and sessions. Each is the site's own
 * function (`src/hub/*`) read as the viewer in the row's circle, then parsed
 * through its schema, so `/v1` answers exactly its contract and nothing a hub
 * type grows later leaks out unannounced.
 */

/** Every session on your calendar, six weeks out, with your own answer. */
export async function agendaOf(env: Env, userId: string, now: Date): Promise<z.infer<typeof Agenda>> {
  // The home circle's clock until the dashboard spans circles (phase 11). The
  // `mine` scope keeps a row on the viewer's own seat alone and never reads
  // `organiser`, so the home circle's viewer is safe here; a wider scope would
  // need the viewer of each row's own circle.
  const viewer = await viewerIn(env, userId, HOME_CIRCLE);
  const agenda = await agendaFor(env, viewer, "mine", now);
  const tests = await testsHiddenFrom(env, userId, agenda.rows);
  return Agenda.parse({ ...agenda, rows: agenda.rows.filter((r) => !tests.has(r.sessionId)) });
}

/**
 * The sessions of test games among these rows that this person doesn't run
 * the circle of: a test never reaches anybody but its organisers (AGENTS.md),
 * a seat on it included.
 */
async function testsHiddenFrom(
  env: Env,
  userId: string,
  rows: { sessionId: string; campaignId: string | null; gameDayId: string | null }[],
): Promise<Set<string>> {
  const d = db(env);
  const campaignIds = [...new Set(rows.flatMap((r) => (r.campaignId ? [r.campaignId] : [])))];
  const dayIds = [...new Set(rows.flatMap((r) => (r.gameDayId ? [r.gameDayId] : [])))];
  const testCircle = new Map<string, string>();
  if (campaignIds.length) {
    for (const c of await d
      .select({ id: schema.campaigns.id, staging: schema.campaigns.staging, circleId: schema.campaigns.circleId })
      .from(schema.campaigns)
      .where(inArray(schema.campaigns.id, campaignIds))
      .all()) {
      if (c.staging === 1) testCircle.set(`c:${c.id}`, circleOf(c));
    }
  }
  if (dayIds.length) {
    for (const day of await d
      .select({ id: schema.gameDays.id, staging: schema.games.staging, circleId: schema.gameDays.circleId })
      .from(schema.gameDays)
      .leftJoin(schema.games, eq(schema.gameDays.gameId, schema.games.id))
      .where(inArray(schema.gameDays.id, dayIds))
      .all()) {
      if (day.staging === 1) testCircle.set(`d:${day.id}`, circleOf(day));
    }
  }
  const hidden = new Set<string>();
  for (const row of rows) {
    const circleId = testCircle.get(row.campaignId ? `c:${row.campaignId}` : `d:${row.gameDayId}`);
    if (circleId && !(await viewerIn(env, userId, circleId)).organiser) hidden.add(row.sessionId);
  }
  return hidden;
}

/** The campaigns you sit at or run, newest first. A test campaign only for whoever runs its circle. */
export async function campaignsOf(env: Env, userId: string): Promise<z.infer<typeof CampaignSummary>[]> {
  const rows = await db(env)
    .select({ campaign: schema.campaigns, role: schema.campaignMembers.role })
    .from(schema.campaignMembers)
    .innerJoin(schema.campaigns, eq(schema.campaignMembers.campaignId, schema.campaigns.id))
    .where(eq(schema.campaignMembers.userId, userId))
    .orderBy(desc(schema.campaigns.createdAt))
    .all();
  const shown = [];
  for (const row of rows) {
    if (row.campaign.staging === 1 && !(await viewerIn(env, userId, circleOf(row.campaign))).organiser) continue;
    shown.push(row);
  }
  return shown.map(({ campaign, role }) =>
    CampaignSummary.parse({
      id: campaign.id,
      circleId: circleOf(campaign),
      name: campaign.name,
      state: campaign.state,
      role,
    }),
  );
}

/** One campaign's home, as its page shows it to this viewer, or undefined when they may not see it. */
async function homeOf(env: Env, id: string, userId: string | undefined, origin: string, now: Date) {
  const viewer = await viewerIn(env, userId, await circleOfCampaign(env, id));
  // homeBase answers a board game by the same slug when no campaign has it.
  const home = await homeBase(env, id, viewer, origin, now);
  return home?.kind === "campaign" ? home : undefined;
}

export async function campaignOf(
  env: Env,
  id: string,
  userId: string | undefined,
  origin: string,
  now: Date,
): Promise<z.infer<typeof Campaign> | undefined> {
  const home = await homeOf(env, id, userId, origin, now);
  return home ? Campaign.parse({ id: home.slug, ...home }) : undefined;
}

export async function rosterOf(
  env: Env,
  id: string,
  userId: string | undefined,
  origin: string,
  now: Date,
): Promise<z.infer<typeof Seat>[] | undefined> {
  const home: CampaignHome | undefined = await homeOf(env, id, userId, origin, now);
  return home ? home.roster.map((seat) => Seat.parse(seat)) : undefined;
}

export async function sessionsOf(
  env: Env,
  id: string,
  userId: string | undefined,
  origin: string,
  now: Date,
): Promise<z.infer<typeof CampaignSessions> | undefined> {
  const home = await homeOf(env, id, userId, origin, now);
  return home ? CampaignSessions.parse({ upcoming: home.upcoming, past: home.past }) : undefined;
}

/**
 * One session and its answers, for the people playing at its table and those who run
 * its circle. Anybody else, and a session that isn't there, get undefined:
 * who said they can't make it is the table's business.
 */
export async function sessionOf(env: Env, id: string, userId: string | undefined): Promise<z.infer<typeof Session> | undefined> {
  if (!userId) return undefined;
  const d = db(env);
  const session = await d.select().from(schema.sessions).where(eq(schema.sessions.id, id)).get();
  if (!session) return undefined;

  const kind = session.campaignId ? "campaign" : "game-day";
  const parentId = session.campaignId ?? session.gameDayId;
  if (!parentId) return undefined;
  const circleId = session.campaignId
    ? await circleOfCampaign(env, session.campaignId)
    : await circleOfGameDay(env, parentId);
  const viewer = await viewerIn(env, userId, circleId);
  // Seeing the table at all comes first: a test game stays an organiser's.
  if (!(await listingFor(env, kind, parentId, viewer))) return undefined;
  // At the table means playing in it: the roster, an In seat, the host. Not
  // somebody Interested or on the waitlist.
  if (!viewer.organiser && !(await isPlayingIn(env, kind, parentId, userId))) return undefined;

  const answers = await d
    .select({ user: schema.users, intent: schema.attendance.intent })
    .from(schema.attendance)
    .innerJoin(schema.users, eq(schema.attendance.userId, schema.users.discordId))
    .where(and(eq(schema.attendance.sessionId, id), inArray(schema.attendance.intent, ["in", "out", "maybe"])))
    .all();

  return Session.parse({
    id: session.id,
    campaignId: session.campaignId,
    gameDayId: session.gameDayId,
    number: session.number,
    title: session.title,
    startsAt: session.startsAt,
    endsAt: session.endsAt,
    state: session.state,
    location: session.location,
    attendance: answers.map((a) => ({ person: personFrom(a.user), intent: a.intent })),
  });
}
