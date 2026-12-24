import {
  parseAdminBulkEmailResponse,
  parseAdminReportListResponse,
  parseAdminReportModerationResponse,
  parseAdminResendConsentResponse,
  parseAdminSessionResponse,
  parseAdminWishBulkModerationResponse,
  parseAdminWishListResponse,
  parseAdminWishModerationResponse,
  parseCampaignConfig,
  parseCreateReportResponse,
  parseCreateWishResponse,
  parseLikeWishResponse,
  parseRecipientConsentLookupResponse,
  parseRecipientConsentSubmitResponse,
  parseWishListResponse,
  type AdminBulkEmailRequest,
  type AdminBulkEmailResponse,
  type AdminLoginRequest,
  type AdminReportListQuery,
  type AdminReportListResponse,
  type AdminReportModerationRequest,
  type AdminReportModerationResponse,
  type AdminResendConsentResponse,
  type AdminSessionResponse,
  type AdminWishBulkModerationRequest,
  type AdminWishBulkModerationResponse,
  type AdminWishListQuery,
  type AdminWishListResponse,
  type AdminWishModerationRequest,
  type AdminWishModerationResponse,
  type CampaignConfig,
  type CreateReportRequest,
  type CreateReportResponse,
  type CreateWishRequest,
  type CreateWishResponse,
  type LikeWishResponse,
  type RecipientConsentLookupResponse,
  type RecipientConsentSubmitRequest,
  type RecipientConsentSubmitResponse,
  type WishId,
  type WishListQuery,
  type WishListResponse,
} from "@/shared/contracts";
import {
  createFetchTransport,
  createIdempotencyKey,
  type ApiTransport,
  type RequestOptions,
} from "./http";
import {
  assertMockAllowed,
  createMockApiTransport,
  type MockAdapterOptions,
} from "./mock-adapter";

export interface ApiClientOptions {
  transport?: ApiTransport;
  useMock?: boolean;
  mockOptions?: MockAdapterOptions;
}

function buildQueryString(
  params: Record<string, string | number | undefined>
): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) {
      search.set(key, String(value));
    }
  }
  const str = search.toString();
  return str.length > 0 ? `?${str}` : "";
}

export function createApiClient(options: ApiClientOptions = {}) {
  const shouldUseMock =
    options.useMock ?? process.env.NEXT_PUBLIC_USE_MOCK_API === "true";

  let transport: ApiTransport;
  if (options.transport) {
    transport = options.transport;
  } else if (shouldUseMock) {
    assertMockAllowed(options.mockOptions?.nodeEnv);
    transport = createMockApiTransport(options.mockOptions);
  } else {
    transport = createFetchTransport({ basePath: "/api" });
  }

  return {
    async getConfig(reqOptions?: RequestOptions): Promise<CampaignConfig> {
      const raw = await transport.request<unknown>(
        "GET",
        "/config",
        undefined,
        reqOptions
      );
      return parseCampaignConfig(raw);
    },

    async listWishes(
      query: WishListQuery = {},
      reqOptions?: RequestOptions
    ): Promise<WishListResponse> {
      const qs = buildQueryString({
        cursor: query.cursor,
        limit: query.limit,
      });
      const raw = await transport.request<unknown>(
        "GET",
        `/wishes${qs}`,
        undefined,
        reqOptions
      );
      return parseWishListResponse(raw);
    },

    async createWish(
      input: CreateWishRequest,
      reqOptions: RequestOptions = {}
    ): Promise<CreateWishResponse> {
      const idempotencyKey =
        reqOptions.idempotencyKey ?? createIdempotencyKey();
      const raw = await transport.request<unknown>("POST", "/wishes", input, {
        ...reqOptions,
        idempotencyKey,
      });
      return parseCreateWishResponse(raw);
    },

    async likeWish(
      wishId: WishId,
      reqOptions?: RequestOptions
    ): Promise<LikeWishResponse> {
      const raw = await transport.request<unknown>(
        "PUT",
        `/wishes/${encodeURIComponent(wishId)}/like`,
        undefined,
        reqOptions
      );
      return parseLikeWishResponse(raw);
    },

    async unlikeWish(
      wishId: WishId,
      reqOptions?: RequestOptions
    ): Promise<LikeWishResponse> {
      const raw = await transport.request<unknown>(
        "DELETE",
        `/wishes/${encodeURIComponent(wishId)}/like`,
        undefined,
        reqOptions
      );
      return parseLikeWishResponse(raw);
    },

    async reportWish(
      wishId: WishId,
      input: CreateReportRequest,
      reqOptions: RequestOptions = {}
    ): Promise<CreateReportResponse> {
      const idempotencyKey =
        reqOptions.idempotencyKey ?? createIdempotencyKey();
      const raw = await transport.request<unknown>(
        "POST",
        `/wishes/${encodeURIComponent(wishId)}/reports`,
        input,
        {
          ...reqOptions,
          idempotencyKey,
        }
      );
      return parseCreateReportResponse(raw);
    },

    async adminLogin(
      input: AdminLoginRequest,
      reqOptions?: RequestOptions
    ): Promise<AdminSessionResponse> {
      const raw = await transport.request<unknown>(
        "POST",
        "/admin/login",
        input,
        reqOptions
      );
      return parseAdminSessionResponse(raw);
    },

    async adminGetSession(
      reqOptions?: RequestOptions
    ): Promise<AdminSessionResponse> {
      const raw = await transport.request<unknown>(
        "GET",
        "/admin/session",
        undefined,
        reqOptions
      );
      return parseAdminSessionResponse(raw);
    },

    async adminLogout(reqOptions?: RequestOptions): Promise<void> {
      await transport.request<void>(
        "POST",
        "/admin/logout",
        undefined,
        reqOptions
      );
    },

    async adminListWishes(
      query: AdminWishListQuery = {},
      reqOptions?: RequestOptions
    ): Promise<AdminWishListResponse> {
      const qs = buildQueryString({
        status: query.status,
        cursor: query.cursor,
        limit: query.limit,
      });
      const raw = await transport.request<unknown>(
        "GET",
        `/admin/wishes${qs}`,
        undefined,
        reqOptions
      );
      return parseAdminWishListResponse(raw);
    },

    async adminModerateWish(
      wishId: WishId,
      input: AdminWishModerationRequest,
      reqOptions?: RequestOptions
    ): Promise<AdminWishModerationResponse> {
      const raw = await transport.request<unknown>(
        "PATCH",
        `/admin/wishes/${encodeURIComponent(wishId)}`,
        input,
        reqOptions
      );
      return parseAdminWishModerationResponse(raw);
    },

    async adminBulkModerateWishes(
      input: AdminWishBulkModerationRequest,
      reqOptions?: RequestOptions
    ): Promise<AdminWishBulkModerationResponse> {
      const raw = await transport.request<unknown>(
        "PATCH",
        "/admin/wishes",
        input,
        reqOptions
      );
      return parseAdminWishBulkModerationResponse(raw);
    },

    async adminListReports(
      query: AdminReportListQuery = {},
      reqOptions?: RequestOptions
    ): Promise<AdminReportListResponse> {
      const qs = buildQueryString({
        cursor: query.cursor,
        limit: query.limit,
      });
      const raw = await transport.request<unknown>(
        "GET",
        `/admin/reports${qs}`,
        undefined,
        reqOptions
      );
      return parseAdminReportListResponse(raw);
    },

    async adminModerateReports(
      wishId: WishId,
      input: AdminReportModerationRequest,
      reqOptions?: RequestOptions
    ): Promise<AdminReportModerationResponse> {
      const raw = await transport.request<unknown>(
        "PATCH",
        `/admin/reports/${encodeURIComponent(wishId)}`,
        input,
        reqOptions
      );
      return parseAdminReportModerationResponse(raw);
    },

    async adminResendConsent(
      wishId: WishId,
      reqOptions?: RequestOptions
    ): Promise<AdminResendConsentResponse> {
      const raw = await transport.request<unknown>(
        "POST",
        `/admin/wishes/${encodeURIComponent(wishId)}/resend-consent`,
        undefined,
        reqOptions
      );
      return parseAdminResendConsentResponse(raw);
    },

    async adminSendBulkEmails(
      input: AdminBulkEmailRequest,
      reqOptions?: RequestOptions
    ): Promise<AdminBulkEmailResponse> {
      const raw = await transport.request<unknown>(
        "POST",
        "/admin/wishes/emails",
        input,
        reqOptions
      );
      return parseAdminBulkEmailResponse(raw);
    },

    async getRecipientConsent(
      token: string,
      reqOptions?: RequestOptions
    ): Promise<RecipientConsentLookupResponse> {
      const qs = buildQueryString({ token });
      const raw = await transport.request<unknown>(
        "GET",
        `/consent${qs}`,
        undefined,
        reqOptions
      );
      return parseRecipientConsentLookupResponse(raw);
    },

    async submitRecipientConsent(
      input: RecipientConsentSubmitRequest,
      reqOptions?: RequestOptions
    ): Promise<RecipientConsentSubmitResponse> {
      const raw = await transport.request<unknown>(
        "POST",
        "/consent",
        input,
        reqOptions
      );
      return parseRecipientConsentSubmitResponse(raw);
    },
  } as const;
}

export type ApiClient = ReturnType<typeof createApiClient>;

export const apiClient = createApiClient();
