import type { NextRequest } from "next/server";
import type { CampaignConfig } from "@/shared/contracts";
import { getRevealStatus } from "@/lib/server/clock";
import { getCampaignEnv } from "@/lib/server/env";
import { handleRouteError, jsonNoStore } from "@/lib/server/errors";

export async function GET(request: NextRequest) {
  try {
    // Accessing request headers guarantees Next.js 16 Cache Components never prerenders this route.
    void request.headers.get("accept");

    const env = getCampaignEnv();
    const { now, revealAt, revealed } = getRevealStatus();

    const payload: CampaignConfig = {
      server_time: now.toISOString(),
      reveal_at: revealAt.toISOString(),
      revealed,
      donation: {
        enabled: env.donation.enabled,
        qr_image_url: env.donation.qr_image_url,
        recipient_unit: env.donation.recipient_unit,
        account_holder: env.donation.account_holder,
        transfer_note: env.donation.transfer_note,
        official_source_url: env.donation.official_source_url,
      },
      ...(env.donationDetails ? { donation_details: env.donationDetails } : {}),
      challenge: env.challenge,
    };

    return jsonNoStore(payload, { status: 200 });
  } catch (error) {
    return handleRouteError(error);
  }
}
