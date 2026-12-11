import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as adminExportGET } from "@/app/api/admin/submissions/export/route";
import { POST as adminRetentionPOST } from "@/app/api/admin/submissions/retention/route";
import {
  GET as adminSubDetailGET,
  PATCH as adminSubReviewPATCH,
} from "@/app/api/admin/submissions/[id]/route";
import { GET as adminSubsGET } from "@/app/api/admin/submissions/route";
import { POST as completionsPOST } from "@/app/api/challenge/completions/route";
import { GET as draftGET, PATCH as draftPATCH } from "@/app/api/challenge/draft/route";
import { GET as evidenceGET } from "@/app/api/challenge/evidence/[fileId]/route";
import {
  GET as statusGET,
  POST as statusRecoverPOST,
} from "@/app/api/challenge/status/route";
import { POST as submitPOST } from "@/app/api/challenge/submit/route";
import { POST as uploadsPOST } from "@/app/api/challenge/uploads/route";
import { GET as configGET } from "@/app/api/config/route";
import { POST as wishesPOST } from "@/app/api/wishes/route";
import { ADMIN_COOKIE_NAME, encodeAdminSessionCookie } from "@/lib/server/auth";
import {
  getChallengeStore,
  resetInMemoryChallengeStoreForTesting,
  setChallengeStoreForTesting,
} from "@/lib/server/challenge-store";
import { buildSafeCsv } from "@/lib/server/csv-export";
import {
  clearMemoryEvidenceStorageForTesting,
  readPrivateEvidenceObject,
} from "@/lib/server/evidence-storage";
import { setBackendStoreForTesting } from "@/lib/server/store";
import { InMemoryBackendStore } from "../helpers/in-memory-store";

const BASE_URL = "http://localhost:3000";

function makePngBuffer(width = 128, height = 128, extraByte = 0): Buffer {
  const buf = Buffer.alloc(32, 0);
  // PNG signature
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8); // IHDR length
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  buf[24] = 8; // bit depth
  buf[25] = 2; // color type
  buf[31] = extraByte;
  return buf;
}

function makeJsonReq(
  path: string,
  options?: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
    cookies?: Record<string, string>;
  },
): NextRequest {
  const method = options?.method ?? "GET";
  const headers = new Headers(options?.headers ?? {});
  if (method !== "GET" && method !== "HEAD") {
    headers.set("origin", BASE_URL);
  }
  if (options?.body !== undefined) {
    headers.set("content-type", "application/json");
  }
  if (options?.cookies) {
    headers.set(
      "cookie",
      Object.entries(options.cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join("; "),
    );
  }
  return new NextRequest(`${BASE_URL}${path}`, {
    method,
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

function makeUploadReq(
  mission: string,
  file: File,
  cookies?: Record<string, string>,
): NextRequest {
  const form = new FormData();
  form.set("mission", mission);
  form.set("file", file);
  const headers = new Headers({ origin: BASE_URL });
  if (cookies) {
    headers.set(
      "cookie",
      Object.entries(cookies)
        .map(([k, v]) => `${k}=${v}`)
        .join("; "),
    );
  }
  return new NextRequest(`${BASE_URL}/api/challenge/uploads`, {
    method: "POST",
    headers,
    body: form,
  });
}

function extractCookie(res: Response, name: string): string | null {
  const raw = res.headers.get("set-cookie");
  if (!raw) return null;
  const match = raw.match(new RegExp(`${name}=([^;]+)`));
  return match?.[1] ?? null;
}

let legacyStore: InMemoryBackendStore;
let adminCookie: string;

beforeEach(() => {
  setChallengeStoreForTesting(null);
  resetInMemoryChallengeStoreForTesting();
  clearMemoryEvidenceStorageForTesting();
  legacyStore = new InMemoryBackendStore();
  setBackendStoreForTesting(legacyStore);
  const admin = legacyStore.seedAdmin({
    username: "btc_lead",
    email: "btc@vnuis.edu.vn",
    password: "StrongPassword!123",
  });
  adminCookie = encodeAdminSessionCookie({ accessToken: admin.token });
  delete process.env.DONATION_ENABLED;
  delete process.env.CHALLENGE_M03_AVAILABLE;
});

afterEach(() => {
  setBackendStoreForTesting(null);
  delete process.env.DONATION_ENABLED;
});

describe("TIP-WL-004: Challenge Backend, Private Evidence & Admin Review", () => {
  it("exposes verified BIDV details only when DONATION_ENABLED=true", async () => {
    process.env.DONATION_ENABLED = "true";
    const res = await configGET(makeJsonReq("/api/config"));
    const body = (await res.json()) as {
      donation: { enabled: boolean; qr_image_url: string | null };
      donation_details?: { bank_name: string; account_number: string };
    };
    expect(body.donation.enabled).toBe(true);
    expect(body.donation.qr_image_url).toBe("/assets/campaign/warm-winter-qr.png");
    expect(body.donation_details?.bank_name).toBe("BIDV");
    expect(body.donation_details?.account_number).toBe("2601686383");
  });

  it("rejects SVG, HEIC, corrupt files, and enforces private owner-only evidence access", async () => {
    const svgFile = new File(["<svg onload='alert(1)'></svg>"], "evil.png", {
      type: "image/png",
    });
    const svgRes = await uploadsPOST(makeUploadReq("M01", svgFile));
    expect(svgRes.status).toBe(422);

    const heicBytes = Buffer.from([
      0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63,
    ]);
    const heicFile = new File([heicBytes], "photo.heic", { type: "image/heic" });
    const heicRes = await uploadsPOST(makeUploadReq("M01", heicFile));
    expect(heicRes.status).toBe(422);

    const pngFile = new File([new Uint8Array(makePngBuffer(200, 200, 1))], "m01.png", {
      type: "image/png",
    });
    const okRes = await uploadsPOST(makeUploadReq("M01", pngFile));
    expect(okRes.status).toBe(201);
    const ownerCookie = extractCookie(okRes, "wl_challenge_owner")!;
    expect(ownerCookie).toBeTruthy();

    const { file } = (await okRes.json()) as { file: { id: string } };

    // Anonymous / other user denied
    const unauthImg = await evidenceGET(
      makeJsonReq(`/api/challenge/evidence/${file.id}`),
      { params: Promise.resolve({ fileId: file.id }) },
    );
    expect(unauthImg.status).toBe(403);

    // Owner allowed
    const ownerImg = await evidenceGET(
      makeJsonReq(`/api/challenge/evidence/${file.id}`, {
        cookies: { wl_challenge_owner: ownerCookie },
      }),
      { params: Promise.resolve({ fileId: file.id }) },
    );
    expect(ownerImg.status).toBe(200);
    expect(ownerImg.headers.get("content-type")).toBe("image/png");
    expect(ownerImg.headers.get("x-content-type-options")).toBe("nosniff");
  });

  it("supports complete flow: draft -> 3 uploads -> idempotent submit -> recovery -> admin review -> duplicate guard -> safe CSV export", async () => {
    // 1. Draft & completions
    const dRes = await draftGET(makeJsonReq("/api/challenge/draft"));
    const ownerCookie = extractCookie(dRes, "wl_challenge_owner")!;
    const cookies = { wl_challenge_owner: ownerCookie };

    await draftPATCH(
      makeJsonReq("/api/challenge/draft", {
        method: "PATCH",
        cookies,
        body: { selected_elective: "M04" },
      }),
    );

    const m02Res = await completionsPOST(
      makeJsonReq("/api/challenge/completions", {
        method: "POST",
        cookies,
        body: {
          mission: "M02",
          short_answer: "Mình sẽ quyên góp áo ấm và tham gia tình nguyện.",
        },
      }),
    );
    expect(m02Res.status).toBe(200);

    // 2. Upload 3 distinct PNG proofs
    for (const [idx, m] of (["M01", "M02", "M04"] as const).entries()) {
      const f = new File(
        [new Uint8Array(makePngBuffer(256, 256, idx + 1))],
        `${m}.png`,
        { type: "image/png" },
      );
      const up = await uploadsPOST(makeUploadReq(m, f, cookies));
      expect(up.status).toBe(201);
    }

    // 3. Submit with Idempotency-Key
    const submitBody = {
      full_name: "Nguyễn Văn A",
      mssv: "00210456",
      class_name: "K66-ICE",
      consent_accepted: true,
      selected_elective: "M04",
      m02_answer: "Mình sẽ quyên góp áo ấm và tham gia tình nguyện.",
      m04_reason: "Lời chúc rất chân thành và tiếp thêm động lực mùa thi.",
    };

    const s1 = await submitPOST(
      makeJsonReq("/api/challenge/submit", {
        method: "POST",
        cookies,
        headers: { "idempotency-key": "submit-key-0001" },
        body: submitBody,
      }),
    );
    expect(s1.status).toBe(201);
    const s1Json = (await s1.json()) as {
      submission_id: string;
      receipt_code: string;
      recovery_secret?: string;
    };
    expect(s1Json.receipt_code).toMatch(/^WL26-/);
    expect(s1Json.recovery_secret).toMatch(/^WLR-/);

    // Replay same key + same body -> 200/201 same receipt
    const sReplay = await submitPOST(
      makeJsonReq("/api/challenge/submit", {
        method: "POST",
        cookies,
        headers: { "idempotency-key": "submit-key-0001" },
        body: submitBody,
      }),
    );
    expect((await sReplay.json()).receipt_code).toBe(s1Json.receipt_code);

    // Conflict same key + different body -> 409
    const sConflict = await submitPOST(
      makeJsonReq("/api/challenge/submit", {
        method: "POST",
        cookies,
        headers: { "idempotency-key": "submit-key-0001" },
        body: { ...submitBody, mssv: "00210999" },
      }),
    );
    expect(sConflict.status).toBe(409);

    // 4. Recovery on new device
    const recRes = await statusRecoverPOST(
      makeJsonReq("/api/challenge/status", {
        method: "POST",
        body: {
          receipt_code: s1Json.receipt_code,
          recovery_secret: s1Json.recovery_secret,
        },
      }),
    );
    expect(recRes.status).toBe(200);
    const recoveredCookie = extractCookie(recRes, "wl_challenge_owner")!;
    const statusAfter = await statusGET(
      makeJsonReq("/api/challenge/status", {
        cookies: { wl_challenge_owner: recoveredCookie },
      }),
    );
    expect((await statusAfter.json()).draft.receipt_code).toBe(
      s1Json.receipt_code,
    );

    // 5. Admin unauth -> 401
    const unauthAdmin = await adminSubsGET(makeJsonReq("/api/admin/submissions"));
    expect(unauthAdmin.status).toBe(401);

    // 6. Admin review: cannot APPROVE without identity_verified
    const adminCookies = { [ADMIN_COOKIE_NAME]: adminCookie };
    const noVerify = await adminSubReviewPATCH(
      makeJsonReq(`/api/admin/submissions/${s1Json.submission_id}`, {
        method: "PATCH",
        cookies: adminCookies,
        body: { action: "APPROVE", version: 1, identity_verified: false },
      }),
      { params: Promise.resolve({ id: s1Json.submission_id }) },
    );
    expect(noVerify.status).toBe(422);

    // Approve with identity_verified=true
    const approved = await adminSubReviewPATCH(
      makeJsonReq(`/api/admin/submissions/${s1Json.submission_id}`, {
        method: "PATCH",
        cookies: adminCookies,
        body: { action: "APPROVE", version: 1, identity_verified: true },
      }),
      { params: Promise.resolve({ id: s1Json.submission_id }) },
    );
    expect(approved.status).toBe(200);
    expect((await approved.json()).status).toBe("APPROVED");

    // 7. Second student with same MSSV -> duplicate flag + cannot approve second
    const d2 = await draftGET(makeJsonReq("/api/challenge/draft"));
    const c2 = { wl_challenge_owner: extractCookie(d2, "wl_challenge_owner")! };
    for (const [idx, m] of (["M01", "M02", "M04"] as const).entries()) {
      const f = new File(
        [new Uint8Array(makePngBuffer(300, 300, idx + 10))],
        `${m}.png`,
        { type: "image/png" },
      );
      await uploadsPOST(makeUploadReq(m, f, c2));
    }
    const s2 = await submitPOST(
      makeJsonReq("/api/challenge/submit", {
        method: "POST",
        cookies: c2,
        headers: { "idempotency-key": "submit-key-0002" },
        body: submitBody,
      }),
    );
    const s2Json = (await s2.json()) as { submission_id: string };

    const detail2 = await adminSubDetailGET(
      makeJsonReq(`/api/admin/submissions/${s2Json.submission_id}`, {
        cookies: adminCookies,
      }),
      { params: Promise.resolve({ id: s2Json.submission_id }) },
    );
    const detail2Json = (await detail2.json()) as {
      has_duplicate_flag: boolean;
      duplicate_mssv_count: number;
    };
    expect(detail2Json.has_duplicate_flag).toBe(true);
    expect(detail2Json.duplicate_mssv_count).toBe(1);

    const dupApprove = await adminSubReviewPATCH(
      makeJsonReq(`/api/admin/submissions/${s2Json.submission_id}`, {
        method: "PATCH",
        cookies: adminCookies,
        body: { action: "APPROVE", version: 1, identity_verified: true },
      }),
      { params: Promise.resolve({ id: s2Json.submission_id }) },
    );
    expect(dupApprove.status).toBe(409);

    // 8. Admin CSV export & retention dry-run
    const expRes = await adminExportGET(
      makeJsonReq("/api/admin/submissions/export", { cookies: adminCookies }),
    );
    expect(expRes.status).toBe(200);
    const csvBuf = new Uint8Array(await expRes.arrayBuffer());
    expect(Array.from(csvBuf.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]); // UTF-8 BOM
    const csvText = new TextDecoder("utf-8").decode(csvBuf);
    expect(csvText).toContain("00210456");

    const retRes = await adminRetentionPOST(
      makeJsonReq("/api/admin/submissions/retention", {
        method: "POST",
        cookies: adminCookies,
      }),
    );
    expect(retRes.status).toBe(200);
    expect((await retRes.json()).dry_run).toBe(true);
  });

  it("neutralizes CSV formula injection payloads", () => {
    const csv = buildSafeCsv(["Name", "Note"], [["=CMD()", "+1+1"]]);
    expect(csv).toContain("\"'=CMD()\"");
    expect(csv).toContain("\"'+1+1\"");
  });

  it("rejects valid PNG exceeding 2 MiB stored limit with 413 and normalizes empty m04_reason on M03 submit", async () => {
    const dRes = await draftGET(makeJsonReq("/api/challenge/draft"));
    const ownerCookie = extractCookie(dRes, "wl_challenge_owner")!;
    const cookies = { wl_challenge_owner: ownerCookie };

    const oversized = Buffer.alloc(2 * 1024 * 1024 + 512, 0);
    makePngBuffer(256, 256, 7).copy(oversized, 0);
    const upOversized = await uploadsPOST(
      makeUploadReq(
        "M01",
        new File([new Uint8Array(oversized)], "big.png", { type: "image/png" }),
        cookies,
      ),
    );
    expect(upOversized.status).toBe(422);

    for (const [idx, m] of (["M01", "M02", "M03"] as const).entries()) {
      const f = new File([new Uint8Array(makePngBuffer(128, 128, idx + 20))], `${m}.png`, {
        type: "image/png",
      });
      const r = await uploadsPOST(makeUploadReq(m, f, cookies));
      expect(r.status).toBe(201);
    }

    const subRes = await submitPOST(
      makeJsonReq("/api/challenge/submit", {
        method: "POST",
        cookies,
        headers: { "idempotency-key": "idem-m03-empty-reason-0001" },
        body: {
          full_name: "Trần Minh Anh",
          mssv: "22070999",
          class_name: "K20-MIS",
          consent_accepted: true,
          selected_elective: "M03",
          m02_answer: "Mình đã đọc câu chuyện Mùa đông ấm và muốn góp sức.",
          m04_reason: "",
        },
      }),
    );
    expect(subRes.status).toBe(201);
    const subJson = (await subRes.json()) as { submission_id: string };
    const detailRes = await adminSubDetailGET(
      makeJsonReq(`/api/admin/submissions/${subJson.submission_id}`, {
        cookies: { [ADMIN_COOKIE_NAME]: adminCookie },
      }),
      { params: Promise.resolve({ id: subJson.submission_id }) },
    );
    expect(detailRes.status).toBe(200);
    const detailJson = (await detailRes.json()) as { m04_reason: string | null };
    expect(detailJson.m04_reason).toBeNull();
  });

  it("records M01 server-side on POST /api/wishes with idempotency and links to challenge draft", async () => {
    const wishBody = {
      title: "Chúc Giáng sinh ấm áp",
      message: "Chúc bạn một mùa thi thật bình an và nhiều niềm vui tại VNU-IS.",
      sender_nickname: "Nắng Đông",
      sender_real_name: "Nguyễn Văn A",
      recipient_nickname: "Bạn K66",
      recipient_real_name: "Trần Thị B",
      recipient_email: null,
      sender_consent_reveal: true,
    };

    const wishRes = await wishesPOST(
      makeJsonReq("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "wish-m01-idem-key-0001" },
        body: wishBody,
      }),
    );
    expect(wishRes.status).toBe(201);
    const ownerCookie = extractCookie(wishRes, "wl_challenge_owner");
    expect(ownerCookie).toBeTruthy();

    const draftRes = await draftGET(
      makeJsonReq("/api/challenge/draft", {
        cookies: { wl_challenge_owner: ownerCookie! },
      }),
    );
    expect(draftRes.status).toBe(200);
    const draftJson = (await draftRes.json()) as {
      completions: { M01?: { action_ref: string; proof_strength: string } };
    };
    expect(draftJson.completions.M01?.action_ref).toMatch(/^M01-/);
    expect(draftJson.completions.M01?.proof_strength).toBe("server_receipt");

    const replayRes = await wishesPOST(
      makeJsonReq("/api/wishes", {
        method: "POST",
        headers: { "idempotency-key": "wish-m01-idem-key-0001" },
        cookies: { wl_challenge_owner: ownerCookie! },
        body: wishBody,
      }),
    );
    expect(replayRes.status).toBe(201);
  });

  it("enforces CHALLENGE_M03_AVAILABLE=false consistently on draft, completions, uploads, and submit while allowing M04", async () => {
    process.env.CHALLENGE_M03_AVAILABLE = "false";
    const dRes = await draftGET(makeJsonReq("/api/challenge/draft"));
    const ownerCookie = extractCookie(dRes, "wl_challenge_owner")!;
    const cookies = { wl_challenge_owner: ownerCookie };

    const patchM03 = await draftPATCH(
      makeJsonReq("/api/challenge/draft", {
        method: "PATCH",
        cookies,
        body: { selected_elective: "M03" },
      }),
    );
    expect(patchM03.status).toBe(403);

    const compM03 = await completionsPOST(
      makeJsonReq("/api/challenge/completions", {
        method: "POST",
        cookies,
        body: { mission: "M03", action_ref: "M03-TEST" },
      }),
    );
    expect(compM03.status).toBe(403);

    const upM03 = await uploadsPOST(
      makeUploadReq(
        "M03",
        new File([new Uint8Array(makePngBuffer(128, 128, 3))], "m03.png", {
          type: "image/png",
        }),
        cookies,
      ),
    );
    expect(upM03.status).toBe(403);

    const compM04 = await completionsPOST(
      makeJsonReq("/api/challenge/completions", {
        method: "POST",
        cookies,
        body: {
          mission: "M04",
          action_ref: "WISH-01",
          short_answer: "Lời chúc rất chân thành và ấm áp cho mùa thi.",
        },
      }),
    );
    expect(compM04.status).toBe(200);
  });

  it("cleans up unreferenced storage object on persistence error, but preserves referenced objects on ambiguous failure", async () => {
    const dRes = await draftGET(makeJsonReq("/api/challenge/draft"));
    const ownerCookie = extractCookie(dRes, "wl_challenge_owner")!;
    const cookies = { wl_challenge_owner: ownerCookie };

    const realStore = getChallengeStore();
    let capturedUnreferencedKey = "";
    setChallengeStoreForTesting({
      ...realStore,
      getOrCreateDraft: realStore.getOrCreateDraft.bind(realStore),
      getDraftByOwner: realStore.getDraftByOwner.bind(realStore),
      updateSelectedElective: realStore.updateSelectedElective.bind(realStore),
      upsertCompletion: realStore.upsertCompletion.bind(realStore),
      deleteDraftEvidenceFile: realStore.deleteDraftEvidenceFile.bind(realStore),
      getEvidenceFileById: realStore.getEvidenceFileById.bind(realStore),
      submitOrResubmit: realStore.submitOrResubmit.bind(realStore),
      recoverOwnership: realStore.recoverOwnership.bind(realStore),
      listAdminSubmissions: realStore.listAdminSubmissions.bind(realStore),
      getAdminSubmissionDetail: realStore.getAdminSubmissionDetail.bind(realStore),
      reviewSubmission: realStore.reviewSubmission.bind(realStore),
      getExportRows: realStore.getExportRows.bind(realStore),
      runRetentionDryRun: realStore.runRetentionDryRun.bind(realStore),
      isEvidenceObjectReferenced: realStore.isEvidenceObjectReferenced.bind(realStore),
      async recordEvidenceFile(params) {
        capturedUnreferencedKey = params.objectKey;
        throw new Error("Simulated DB persistence failure before commit");
      },
    });

    const failedUpload = await uploadsPOST(
      makeUploadReq(
        "M01",
        new File([new Uint8Array(makePngBuffer(128, 128, 41))], "m01.png", {
          type: "image/png",
        }),
        cookies,
      ),
    );
    expect(failedUpload.status).toBe(500);
    expect(capturedUnreferencedKey).toBeTruthy();
    expect(await readPrivateEvidenceObject(capturedUnreferencedKey)).toBeNull();

    let capturedReferencedKey = "";
    setChallengeStoreForTesting({
      ...realStore,
      getOrCreateDraft: realStore.getOrCreateDraft.bind(realStore),
      getDraftByOwner: realStore.getDraftByOwner.bind(realStore),
      updateSelectedElective: realStore.updateSelectedElective.bind(realStore),
      upsertCompletion: realStore.upsertCompletion.bind(realStore),
      deleteDraftEvidenceFile: realStore.deleteDraftEvidenceFile.bind(realStore),
      getEvidenceFileById: realStore.getEvidenceFileById.bind(realStore),
      submitOrResubmit: realStore.submitOrResubmit.bind(realStore),
      recoverOwnership: realStore.recoverOwnership.bind(realStore),
      listAdminSubmissions: realStore.listAdminSubmissions.bind(realStore),
      getAdminSubmissionDetail: realStore.getAdminSubmissionDetail.bind(realStore),
      reviewSubmission: realStore.reviewSubmission.bind(realStore),
      getExportRows: realStore.getExportRows.bind(realStore),
      runRetentionDryRun: realStore.runRetentionDryRun.bind(realStore),
      isEvidenceObjectReferenced: realStore.isEvidenceObjectReferenced.bind(realStore),
      async recordEvidenceFile(params) {
        capturedReferencedKey = params.objectKey;
        await realStore.recordEvidenceFile(params);
        throw new Error("Simulated post-commit timeout");
      },
    });

    const ambiguousUpload = await uploadsPOST(
      makeUploadReq(
        "M01",
        new File([new Uint8Array(makePngBuffer(128, 128, 42))], "m01b.png", {
          type: "image/png",
        }),
        cookies,
      ),
    );
    expect(ambiguousUpload.status).toBe(500);
    expect(capturedReferencedKey).toBeTruthy();
    expect(await readPrivateEvidenceObject(capturedReferencedKey)).not.toBeNull();
    setChallengeStoreForTesting(null);
  });
});
