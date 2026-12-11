import type { Env } from "../env.ts";
import { canAct } from "./visibility.ts";

/**
 * The site's organiser flag, remembered for a minute per circle and person.
 *
 * One page load asks the hub three or four things, and each answer would
 * otherwise be a guild-member fetch. The flag here only decides what the site
 * *shows* (hidden listings, edit buttons); every organiser *write* goes through
 * the console's gate, which still reads the role fresh on every request.
 */
const ORGANISER_TTL_MS = 60_000;
const organiserSeen = new Map<string, { value: boolean; until: number }>();

/**
 * Whether somebody may run a circle, for what a page *shows*, remembered for a
 * minute per circle and person so the site and `/v1` give the same answer.
 * Discord failing or being slow means "no" here, not a broken page for
 * everybody, and is not remembered.
 */
export async function organiserSeenIn(env: Env, userId: string, circleId: string): Promise<boolean> {
  const key = `${circleId}:${userId}`;
  const seen = organiserSeen.get(key);
  if (seen && seen.until > Date.now()) return seen.value;
  try {
    const value = await canAct(env, userId, { circleId });
    organiserSeen.set(key, { value, until: Date.now() + ORGANISER_TTL_MS });
    return value;
  } catch (error) {
    console.warn("organiser check failed on the site", circleId, error);
    return false;
  }
}

/** For tests: forget every remembered organiser flag. */
export function forgetOrganisers(): void {
  organiserSeen.clear();
}
