import { and, eq, inArray } from "drizzle-orm";
import type { Env } from "../env.ts";
import { db, schema } from "../db/index.ts";
import { SETTING_DEFAULTS, SETTING_KEYS, settingOr } from "../db/settings.ts";
import { agendaBetween, windowAround, type AgendaRow } from "../console/agenda.ts";
import { canSee, type Viewer } from "./visibility.ts";
import { siteVisibility } from "../projection/staging.ts";
import { HOME_CIRCLE } from "../circles/index.ts";

/**
 * The site's agenda: the console's `agendaBetween`, read as the viewer.
 *
 * The numbers are the console's and the bot's, from the one query; this file
 * only decides which rows a person sees and adds their own answer. `mine` is a
 * roster seat on the campaign. `public` adds what is listed for anyone.
 */
export interface HubAgendaRow extends AgendaRow {
  mine: boolean;
  /** Whether they can say In / Maybe / Out: on the roster. */
  canAnswer: boolean;
  /** Their answer, or null for "has not said" (which is not "out"). */
  myIntent: "in" | "out" | "maybe" | null;
}

export async function agendaFor(
  env: Env,
  viewer: Viewer,
  scope: "mine" | "public",
  asOf: Date,
  days = 42,
): Promise<{ asOf: number; rows: HubAgendaRow[] }> {
  const window = windowAround(asOf, days);
  const timeZone = await settingOr<string>(
    env,
    SETTING_KEYS.timezone,
    SETTING_DEFAULTS[SETTING_KEYS.timezone],
    HOME_CIRCLE,
  );
  const agenda = await agendaBetween(env, window.from, window.to, asOf, timeZone);
  if (agenda.rows.length === 0) return { asOf: agenda.asOf, rows: [] };

  const d = db(env);
  const campaignIds = unique(agenda.rows.map((r) => r.campaignId));

  const myCampaigns = new Set<string>();
  const intents = new Map<string, HubAgendaRow["myIntent"]>();

  const visibility = new Map<string, string>();
  for (const ids of chunks(campaignIds)) {
    for (const row of await d
      .select({ id: schema.campaigns.id, visibility: schema.campaigns.visibility, staging: schema.campaigns.staging })
      .from(schema.campaigns)
      .where(inArray(schema.campaigns.id, ids))
      .all()) {
      visibility.set(row.id, siteVisibility(row.visibility, row.staging));
    }
  }
  if (viewer.userId) {
    const userId = viewer.userId;
    for (const row of await d
      .select({ id: schema.campaignMembers.campaignId })
      .from(schema.campaignMembers)
      .where(eq(schema.campaignMembers.userId, userId))
      .all()) {
      myCampaigns.add(row.id);
    }
    for (const ids of chunks(agenda.rows.map((r) => r.sessionId))) {
      for (const row of await d
        .select({ sessionId: schema.attendance.sessionId, intent: schema.attendance.intent })
        .from(schema.attendance)
        .where(and(eq(schema.attendance.userId, userId), inArray(schema.attendance.sessionId, ids)))
        .all()) {
        intents.set(row.sessionId, row.intent);
      }
    }
  }

  const rows: HubAgendaRow[] = [];
  for (const row of agenda.rows) {
    if (!row.campaignId) continue;
    const mine = myCampaigns.has(row.campaignId);
    const vis = (visibility.get(row.campaignId) ?? "members") as "public" | "members" | "organisers";
    const wanted = scope === "mine" ? mine : mine || canSee(vis, viewer, mine);
    if (!wanted) continue;
    rows.push({ ...row, mine, canAnswer: mine, myIntent: intents.get(row.sessionId) ?? null });
  }
  return { asOf: agenda.asOf, rows };
}

/** D1 refuses a statement with more than 100 bound parameters; 90 leaves room for the rest. */
function chunks<T>(items: T[], size = 90): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function unique(ids: (string | null)[]): string[] {
  return [...new Set(ids.filter((id): id is string => id !== null))];
}
