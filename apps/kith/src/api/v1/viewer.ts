import type { Env } from "../../env.ts";
import type { Viewer } from "../../hub/visibility.ts";
import { organiserSeenIn } from "../../http/hub.ts";

/**
 * The viewer as one circle sees them: who they are, and whether they run that
 * circle (the site's minute-long answer, `organiserSeenIn`). Asked per circle,
 * so an organiser of one circle is nobody special in another.
 */
export async function viewerIn(env: Env, userId: string | undefined, circleId: string): Promise<Viewer> {
  if (!userId) return { userId: undefined, organiser: false };
  return { userId, organiser: await organiserSeenIn(env, userId, circleId) };
}
