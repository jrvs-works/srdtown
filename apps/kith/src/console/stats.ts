import type { Env } from "../env.ts";
import { loadCampaignAttendance, type CampaignAttendance } from "../stats/campaign.ts";
import { loadScheduleStats, type ScheduleStats } from "../stats/schedule.ts";

/**
 * The campaign stats view, assembled from the compute functions and nothing
 * else.
 *
 * **Read-only in the strict sense.** Nothing here writes a row, enqueues a
 * message or calls Discord. #47's third checkbox says nothing posts to Discord,
 * and a stats page is exactly the kind of thing somebody later wants a weekly
 * summary post for — so the tests assert the outbox is empty and no message was
 * sent, rather than leaving it to be reasoned about.
 *
 * Neither function computes anything. If a number here were derived rather than
 * passed through, the page would be a second implementation of a statistic and
 * the two would disagree the first time one of them was corrected.
 */
export interface CampaignStats {
  campaignId: string;
  attendance: CampaignAttendance;
  schedule: ScheduleStats;
}

export async function campaignStats(env: Env, campaignId: string): Promise<CampaignStats> {
  return {
    campaignId,
    attendance: await loadCampaignAttendance(env, campaignId),
    schedule: await loadScheduleStats(env, campaignId),
  };
}
