import type { ScheduledDispatchHistoryItem, ScheduledDispatchStatus } from "./state";

export type CampaignHistorySummary = {
  campaignId: string;
  total: number;
  sent: number;
  scheduled: number;
  processing: number;
  failed: number;
  cancelled: number;
  firstScheduledAt: string;
  lastScheduledAt: string;
  campaign: NonNullable<ScheduledDispatchHistoryItem["campaign"]>;
};

export const HISTORY_PAGE_SIZE = 100;

export function sortScheduledDispatchHistory(dispatches: ScheduledDispatchHistoryItem[]) {
  const weight = (status: ScheduledDispatchStatus) => status === "PROCESSING" ? 0 : status === "SCHEDULED" ? 1 : status === "FAILED" ? 2 : status === "SENT" ? 3 : 4;
  return [...dispatches].sort((left, right) => {
    const statusDiff = weight(left.status) - weight(right.status);
    if (statusDiff !== 0) return statusDiff;
    const scheduledDiff = new Date(right.scheduledAt).getTime() - new Date(left.scheduledAt).getTime();
    return scheduledDiff !== 0 ? scheduledDiff : new Date(right.createdAt).getTime() - new Date(left.createdAt).getTime();
  });
}

export function buildScheduledDispatchCampaignSummaries(dispatches: ScheduledDispatchHistoryItem[]): CampaignHistorySummary[] {
  const byCampaign = new Map<string, CampaignHistorySummary>();
  for (const dispatch of dispatches) {
    if (!dispatch.campaignId || !dispatch.campaign) continue;
    const current = byCampaign.get(dispatch.campaignId) ?? { campaignId: dispatch.campaignId, total: 0, sent: 0, scheduled: 0, processing: 0, failed: 0, cancelled: 0, firstScheduledAt: dispatch.scheduledAt, lastScheduledAt: dispatch.scheduledAt, campaign: dispatch.campaign };
    current.total += 1;
    if (dispatch.status === "SENT") current.sent += 1;
    if (dispatch.status === "SCHEDULED") current.scheduled += 1;
    if (dispatch.status === "PROCESSING") current.processing += 1;
    if (dispatch.status === "FAILED") current.failed += 1;
    if (dispatch.status === "CANCELLED") current.cancelled += 1;
    if (new Date(dispatch.scheduledAt).getTime() < new Date(current.firstScheduledAt).getTime()) current.firstScheduledAt = dispatch.scheduledAt;
    if (new Date(dispatch.scheduledAt).getTime() > new Date(current.lastScheduledAt).getTime()) current.lastScheduledAt = dispatch.scheduledAt;
    byCampaign.set(dispatch.campaignId, current);
  }
  return Array.from(byCampaign.values()).sort((left, right) => new Date(right.campaign.createdAt).getTime() - new Date(left.campaign.createdAt).getTime());
}
