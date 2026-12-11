import type { Env } from "../../env.ts";
import type { Viewer } from "../../hub/visibility.ts";
import { organiserSeenIn } from "../../hub/organiser-seen.ts";
import { canAct } from "../../hub/visibility.ts";

/**
 * The viewer as one circle sees them: who they are, and whether they run that
 * circle (the site's minute-long answer, `organiserSeenIn`). Asked per circle,
 * so an organiser of one circle is nobody special in another.
 */
export async function viewerIn(env: Env, userId: string | undefined, circleId: string): Promise<Viewer> {
  if (!userId) return { userId: undefined, organiser: false };
  return { userId, organiser: await organiserSeenIn(env, userId, circleId) };
}

/**
 * The same, for a write: whether they run the circle is asked afresh, not read
 * from the site's minute-long memory, so a role taken away stops a write at
 * once. Discord failing reads as "no", which only ever narrows a write.
 */
export async function freshViewerIn(env: Env, userId: string | undefined, circleId: string): Promise<Viewer> {
  if (!userId) return { userId: undefined, organiser: false };
  try {
    return { userId, organiser: await canAct(env, userId, { circleId }) };
  } catch (error) {
    console.warn("organiser check failed for a /v1 write", circleId, error);
    return { userId, organiser: false };
  }
}
