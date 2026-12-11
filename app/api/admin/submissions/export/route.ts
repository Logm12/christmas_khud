import { NextResponse, type NextRequest } from "next/server";
import { applyRefreshedAdminCookie, requireAdmin } from "@/lib/server/auth";
import { getChallengeStore } from "@/lib/server/challenge-store";
import { buildSafeCsv } from "@/lib/server/csv-export";
import { handleRouteError } from "@/lib/server/errors";
import { getBackendStore } from "@/lib/server/store";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);
    const sp = request.nextUrl.searchParams;
    const status = sp.get("status") ?? "APPROVED";
    const verifiedOnly = sp.get("verifiedOnly") !== "false";

    const store = getChallengeStore();
    const rows = await store.getExportRows({ status, verifiedOnly });

    const headers = [
      "Receipt Code",
      "Full Name",
      "MSSV",
      "Class",
      "Elective",
      "Status",
      "Identity Verification",
      "Submitted At",
      "Reviewed At",
    ] as const;

    const csv = buildSafeCsv(
      headers,
      rows.map((r) => [
        r.receipt_code,
        r.full_name,
        r.mssv,
        r.class_name,
        r.selected_elective,
        r.status,
        r.identity_verification,
        r.submitted_at,
        r.reviewed_at ?? "",
      ]),
    );

    await getBackendStore().writeAuditLog({
      actorId: admin.authUserId,
      action: "CHALLENGE_EXPORT_CSV",
      targetType: "challenge_submission",
      metadata: { status, verifiedOnly, count: rows.length },
    });

    const response = new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition":
          'attachment; filename="winter-lights-2026-submissions.csv"',
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    });
    return applyRefreshedAdminCookie(response, admin);
  } catch (error) {
    return handleRouteError(error);
  }
}
