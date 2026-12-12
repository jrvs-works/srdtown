import type { Env } from "../env.ts";
import { gameFor } from "../hub/safety.ts";
import type { Viewer } from "../hub/visibility.ts";
import { campaignTarget } from "./funnel.ts";

/**
 * What a view is of, as `page_views` names it, or undefined for a page this
 * viewer can't see. Test games are never counted (AGENTS.md: they never reach
 * prod), so an organiser trying one out doesn't show up as a visit.
 */
export async function viewTarget(env: Env, input: Record<string, unknown>, viewer: Viewer): Promise<string | undefined> {
  const id = typeof input.id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(input.id) ? input.id : undefined;
  switch (input.page) {
    case "front":
      return "front";
    case "game": {
      if (!id) return undefined;
      const game = await gameFor(env, id, viewer);
      if (!game || game.staging) return undefined;
      return game.kind === "campaign" ? campaignTarget(id) : `game:${id}`;
    }
    default:
      return undefined;
  }
}
