import { eq, inArray } from "drizzle-orm";
import type { Env } from "../../env.ts";
import { db, schema } from "../../db/index.ts";
import { SETTING_KEYS, SETTING_DEFAULTS, settingOr } from "../../db/settings.ts";
import { HOME_CIRCLE, circleOf } from "../../circles/index.ts";
import { organiserSeenIn } from "../../hub/organiser-seen.ts";
import { personFrom } from "../../hub/people.ts";
import type { Circle, CircleRole, Me } from "./schemas.ts";

/**
 * Who the viewer is and the circles they belong to: the ones they own or
 * organise, the ones whose tables they sit at or are signed up to, and the
 * home circle, whose server everybody who signs in is let into.
 *
 * Undefined for somebody Kith has no row for: a cookie outliving its account.
 */
export async function meFor(env: Env, userId: string): Promise<Me | undefined> {
  const d = db(env);
  const user = await d.select().from(schema.users).where(eq(schema.users.discordId, userId)).get();
  if (!user) return undefined;

  const ids = await circleIdsOf(env, userId);
  const rows = ids.length
    ? await d.select().from(schema.circles).where(inArray(schema.circles.id, ids)).all()
    : [];
  const sorted = rows.sort((a, b) => a.name.localeCompare(b.name));
  const circles = await Promise.all(sorted.map((row) => circleView(env, row, userId)));
  return { user: personFrom(user), circles };
}

/** One circle as the viewer sees it, or undefined when it isn't theirs or they have no account. */
export async function circleFor(env: Env, circleId: string, userId: string): Promise<Circle | undefined> {
  const d = db(env);
  if (!(await d.select({ id: schema.users.discordId }).from(schema.users).where(eq(schema.users.discordId, userId)).get())) {
    return undefined;
  }
  if (!(await circleIdsOf(env, userId)).includes(circleId)) return undefined;
  const row = await d.select().from(schema.circles).where(eq(schema.circles.id, circleId)).get();
  return row ? circleView(env, row, userId) : undefined;
}

async function circleView(env: Env, row: typeof schema.circles.$inferSelect, userId: string): Promise<Circle> {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    timezone: await settingOr(env, SETTING_KEYS.timezone, SETTING_DEFAULTS[SETTING_KEYS.timezone], row.id),
    role: await roleIn(env, row, userId),
  };
}

/**
 * Owner, organiser or member. The organiser answer is the site's own, the
 * same minute-long memory (`organiserSeenIn`), so a page and `/v1` never
 * disagree; a Discord failure reads as member.
 */
async function roleIn(env: Env, row: typeof schema.circles.$inferSelect, userId: string): Promise<CircleRole> {
  if (row.ownerUserId === userId) return "owner";
  return (await organiserSeenIn(env, userId, row.id)) ? "organiser" : "member";
}

/** Every circle the person has a tie to, the home circle always among them. */
export async function circleIdsOf(env: Env, userId: string): Promise<string[]> {
  const d = db(env);
  const [owned, organised, seats, signups] = await Promise.all([
    d.select({ id: schema.circles.id }).from(schema.circles).where(eq(schema.circles.ownerUserId, userId)).all(),
    d
      .select({ id: schema.circleOrganisers.circleId })
      .from(schema.circleOrganisers)
      .where(eq(schema.circleOrganisers.userId, userId))
      .all(),
    d
      .select({ circleId: schema.campaigns.circleId })
      .from(schema.campaignMembers)
      .innerJoin(schema.campaigns, eq(schema.campaignMembers.campaignId, schema.campaigns.id))
      .where(eq(schema.campaignMembers.userId, userId))
      .all(),
    signupCircles(env, userId),
  ]);
  return [
    ...new Set([
      HOME_CIRCLE,
      ...owned.map((r) => r.id),
      ...organised.map((r) => r.id),
      ...seats.map(circleOf),
      ...signups,
    ]),
  ];
}

/** The circles of the forming campaigns and game days somebody is signed up to. */
async function signupCircles(env: Env, userId: string): Promise<string[]> {
  const d = db(env);
  const rows = await d
    .select({ type: schema.signups.targetType, id: schema.signups.targetId })
    .from(schema.signups)
    .where(eq(schema.signups.userId, userId))
    .all();
  const campaignIds = rows.filter((r) => r.type === "campaign_forming").map((r) => r.id);
  const dayIds = rows.filter((r) => r.type === "game_day").map((r) => r.id);
  const [campaigns, days] = await Promise.all([
    campaignIds.length
      ? d.select({ circleId: schema.campaigns.circleId }).from(schema.campaigns).where(inArray(schema.campaigns.id, campaignIds)).all()
      : [],
    dayIds.length
      ? d.select({ circleId: schema.gameDays.circleId }).from(schema.gameDays).where(inArray(schema.gameDays.id, dayIds)).all()
      : [],
  ]);
  return [...campaigns, ...days].map(circleOf);
}
