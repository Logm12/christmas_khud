import type { NextRequest } from "next/server";
import { applyRefreshedAdminCookie, requireAdmin } from "@/lib/server/auth";
import { getChallengeStore } from "@/lib/server/challenge-store";
import { assertValidOrigin } from "@/lib/server/csrf";
import { getCampaignEnv } from "@/lib/server/env";
import { handleRouteError, jsonNoStore } from "@/lib/server/errors";
import { getBackendStore } from "@/lib/server/store";

export async function POST(request: NextRequest) {
  try {
    assertValidOrigin(request);
    const admin = await requireAdmin(request);
    const env = getCampaignEnv();
    const store = getChallengeStore();
    const report = await store.runRetentionDryRun(env.challenge.retention_days);

    await getBackendStore().writeAuditLog({
      actorId: admin.authUserId,
      action: "CHALLENGE_RETENTION_DRY_RUN",
      targetType: "challenge_submission",
      metadata: {
        retention_days: report.retention_days,
        retention_approved: env.challenge.retention_approved,
        orphan_files_count: report.orphan_files_count,
      },
    });

    return applyRefreshedAdminCookie(jsonNoStore(report, { status: 200 }), admin);
  } catch (error) {
    return handleRouteError(error);
  }
}
