import { eq } from "drizzle-orm";
import type { Env } from "../env.ts";
import { db, schema } from "../db/index.ts";
import { listingFor } from "../hub/listings.ts";
import { gameFor } from "../hub/safety.ts";
import type { Viewer } from "../hub/visibility.ts";
import { campaignTarget, dayTarget } from "./funnel.ts";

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
    case "game-day": {
      if (!id || !(await listingFor(env, "game-day", id, viewer))) return undefined;
      const row = await db(env)
        .select({ staging: schema.games.staging })
        .from(schema.gameDays)
        .leftJoin(schema.games, eq(schema.gameDays.gameId, schema.games.id))
        .where(eq(schema.gameDays.id, id))
        .get();
      return row && row.staging !== 1 ? dayTarget(id) : undefined;
    }
    default:
      return undefined;
  }
}
