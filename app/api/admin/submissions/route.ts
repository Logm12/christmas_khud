import type { NextRequest } from "next/server";
import { applyRefreshedAdminCookie, requireAdmin } from "@/lib/server/auth";
import { getChallengeStore } from "@/lib/server/challenge-store";
import { handleRouteError, jsonNoStore } from "@/lib/server/errors";

export async function GET(request: NextRequest) {
  try {
    const admin = await requireAdmin(request);
    const sp = request.nextUrl.searchParams;
    const status = sp.get("status") ?? undefined;
    const search = sp.get("search") ?? undefined;
    const duplicatesOnly = sp.get("duplicatesOnly") === "true";
    const page = Math.max(1, Number.parseInt(sp.get("page") ?? "1", 10) || 1);
    const pageSize = Math.min(
      50,
      Math.max(1, Number.parseInt(sp.get("pageSize") ?? "20", 10) || 20),
    );

    const store = getChallengeStore();
    const result = await store.listAdminSubmissions({
      status,
      search,
      duplicatesOnly,
      page,
      pageSize,
    });

    return applyRefreshedAdminCookie(jsonNoStore(result, { status: 200 }), admin);
  } catch (error) {
    return handleRouteError(error);
  }
}
