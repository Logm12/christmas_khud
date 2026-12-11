import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const AFTER_SCREENSHOT_DIR = path.resolve(
  "docs/winter-lights-upgrade/evidence/after",
);

const ROUTES = [
  "/",
  "/warm-winter",
  "/challenge",
  "/challenge/submit",
  "/send",
  "/wall",
  "/christmas-tree",
  "/admin/login",
] as const;

const VIEWPORTS = [
  { width: 320, height: 700 },
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
] as const;

// Minimal valid 64x64 PNG buffer (89 50 4E 47 ... IHDR 64x64)
function createMinimalPng(width = 120, height = 120): Buffer {
  const buf = Buffer.alloc(64, 0);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write("IHDR", 12, "ascii");
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  buf[24] = 8;
  buf[25] = 2;
  return buf;
}

test.describe("Winter Lights 2026 Upgrade — Responsive & E2E QA", () => {
  test.beforeAll(() => {
    fs.mkdirSync(AFTER_SCREENSHOT_DIR, { recursive: true });
  });

  test("responsive matrix 320px-1440px, light/dark, VI/EN, reduced motion, zero overflow", async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") consoleErrors.push(msg.text());
    });

    await page.emulateMedia({ reducedMotion: "reduce" });

    for (const route of ROUTES) {
      await page.goto(route, { waitUntil: "load" });
      await page.locator("h1").first().waitFor({ state: "visible" });

      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow, `Overflow on ${route} at ${vp.width}px`).toBe(false);
      }
    }

    // Capture representative after screenshots (light/dark, mobile/desktop)
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/warm-winter", { waitUntil: "load" });
    await page.locator("h1").first().waitFor({ state: "visible" });
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOT_DIR, "warm-winter-mobile-light.png"),
      fullPage: true,
    });

    await page
      .getByRole("button", { name: /Chuyển sang giao diện tối/i })
      .first()
      .click();
    await page.waitForTimeout(150);
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOT_DIR, "warm-winter-mobile-dark.png"),
      fullPage: true,
    });
    await page
      .getByRole("button", { name: /Chuyển sang giao diện sáng/i })
      .first()
      .click();

    // Switch to EN and verify bilingual Warm Winter + Challenge
    await page.getByRole("button", { name: "EN" }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Warm Winter 2026",
    );
    await page.getByRole("button", { name: "VI" }).first().click();

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/challenge", { waitUntil: "load" });
    await page.locator("h1").first().waitFor({ state: "visible" });
    await page.waitForTimeout(400);
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOT_DIR, "challenge-desktop-light.png"),
      fullPage: true,
    });

    const realErrors = consoleErrors.filter(
      (msg) => !msg.includes('caret-color:"transparent"'),
    );
    expect(realErrors).toEqual([]);
  });

  test("Storyboard 2.0 6 scenes + M02 reflection + Challenge + 3-image upload & submit + negative HEIC", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });

    // 1. Storyboard 6 scenes + M02 reflection
    await page.goto("/warm-winter", { waitUntil: "load" });
    await expect(page.locator("#scene-1")).toBeVisible();
    await expect(page.locator("#scene-6")).toBeVisible();

    await page
      .locator("#m02-reflection-input")
      .fill("Mình sẽ quyên góp áo ấm và tham gia hoạt động tình nguyện.");
    await page
      .getByRole("button", { name: /Lưu câu trả lời & nhận biên nhận/i })
      .click();
    await expect(page.getByTestId("m02-receipt-card")).toBeVisible();

    // 2. Challenge journey & M04 elective
    await page.goto("/challenge", { waitUntil: "load" });
    await expect(page.getByText(/Tiến độ nhiệm vụ: 1 \/ 3/)).toBeVisible();

    await page
      .locator("#m04-wish-ref")
      .fill("Gửi Mây Mùa Đông");
    await page
      .locator("#m04-reason")
      .fill("Lời chúc rất ấm áp và mang lại động lực trong mùa thi.");
    await page.getByRole("button", { name: /Lưu chia sẻ lời chúc yêu thích/i }).click();
    await expect(page.getByText(/Tiến độ nhiệm vụ: 2 \/ 3/)).toBeVisible();

    // 3. Submit evidence page: negative HEIC check + 3 valid PNG uploads + submit
    await page.goto("/challenge/submit", { waitUntil: "load" });
    await page.screenshot({
      path: path.join(AFTER_SCREENSHOT_DIR, "challenge-submit-mobile-light.png"),
      fullPage: true,
    });

    const pngBytes = createMinimalPng(200, 200);
    // Negative HEIC test on M01
    await page
      .getByTestId("evidence-slot-M01")
      .locator('input[type="file"]')
      .setInputFiles({
        name: "photo.heic",
        mimeType: "image/heic",
        buffer: Buffer.from("ftypheic"),
      });
    await expect(
      page.getByTestId("evidence-slot-M01").getByRole("alert"),
    ).toContainText("HEIC");

    // Upload 3 valid PNGs
    for (const mission of ["M01", "M02", "M04"] as const) {
      await page
        .getByTestId(`evidence-slot-${mission}`)
        .locator('input[type="file"]')
        .setInputFiles({
          name: `${mission}.png`,
          mimeType: "image/png",
          buffer: pngBytes,
        });
      await expect(
        page.getByTestId(`evidence-slot-${mission}`).locator("img"),
      ).toBeVisible();
    }

    await page.locator("#student-full-name").fill("Nguyễn Văn An");
    await page.locator("#student-mssv").fill("00210456");
    await page.locator("#student-class").fill("K66-ICE");
    await page.locator("#challenge-consent").check();

    await page
      .getByRole("button", { name: /Nộp hồ sơ minh chứng/i })
      .click();

    await expect(page.getByTestId("submission-receipt-card")).toBeVisible();
    await expect(page.getByTestId("recovery-secret-card")).toBeVisible();
  });

  test("M01 wish + M02 reflection + M03 tree decoration reaches 3/3 progress and elective switch preserves proofs", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });

    // M01: send wish -> /received records M01
    await page.goto("/send", { waitUntil: "load" });
    await page.locator('input[name="title"]').fill("Lời chúc Giáng sinh ấm áp");
    await page
      .locator('textarea[name="message"]')
      .fill("Chúc các bạn sinh viên VNU-IS một mùa thi thật bình an và nhiều niềm vui.");
    await page.locator('input[name="sender_nickname"]').fill("Người bạn ẩn danh");
    await page.locator('input[name="sender_real_name"]').fill("Nguyễn Văn Bình");
    await page.locator('input[name="recipient_nickname"]').fill("Các bạn K66");
    await page.locator('input[name="recipient_real_name"]').fill("Trần Thị Hoa");
    await page.locator('input[name="sender_consent_reveal"]').check();
    await page.getByRole("button", { name: "Gửi lời chúc ngay" }).click();
    await page.waitForURL("**/received");
    await expect(page.getByTestId("m01-receipt-card")).toBeVisible();

    // M02: warm-winter reflection
    await page.goto("/warm-winter", { waitUntil: "load" });
    await page
      .locator("#m02-reflection-input")
      .fill("Chiến dịch Mùa đông ấm rất ý nghĩa và nhân văn.");
    await page
      .getByRole("button", { name: /Lưu câu trả lời & nhận biên nhận/i })
      .click();
    await expect(page.getByTestId("m02-receipt-card")).toBeVisible();

    // M03: decorate tree & record completion
    await page.goto("/christmas-tree", { waitUntil: "load" });
    await page.locator("svg[role='img']").first().click({ position: { x: 140, y: 180 } });
    await page
      .getByRole("button", { name: /Lưu xác nhận cây thông/i })
      .click();

    // Verify 3/3 progress on /challenge when M03 is selected
    await page.goto("/challenge", { waitUntil: "load" });
    await page.getByRole("radio", { name: /Trang trí cây thông/i }).click();
    await expect(page.getByText(/Tiến độ nhiệm vụ: 3 \/ 3/)).toBeVisible();

    // Switch back to M04 -> M01 & M02 remain completed (2/3)
    await page.getByRole("radio", { name: /Thả tim lời chúc/i }).click();
    await expect(page.getByText(/Tiến độ nhiệm vụ: 2 \/ 3/)).toBeVisible();
  });
});
