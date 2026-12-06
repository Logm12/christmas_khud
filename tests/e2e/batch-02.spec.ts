import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(
  process.cwd(),
  "test-results/screenshots/tip-08"
);

const PUBLIC_ROUTES = [
  "/",
  "/warm-winter",
  "/send",
  "/wall",
  "/rules",
  "/admin/login",
] as const;

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 1440, height: 1024 },
] as const;

async function prepareForScreenshot(page: import("@playwright/test").Page) {
  await page.evaluate(async () => {
    const step = Math.max(300, Math.floor(window.innerHeight * 0.7));
    for (let y = 0; y <= document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForTimeout(350);
}

test.describe("BATCH-02 E2E (TIP-04 to TIP-07)", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  test("no horizontal overflow across all routes at 360, 390 and 1440px, and no admin link in public nav", async ({
    page,
  }) => {
    test.setTimeout(120_000);
    for (const route of PUBLIC_ROUTES) {
      await page.goto(route, { waitUntil: "load" });
      await page.locator("h1").first().waitFor({ state: "visible" });

      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        expect(hasOverflow, `Overflow on ${route} at ${vp.width}px`).toBe(
          false
        );

        if (route !== "/admin/login") {
          const adminLinks = await page
            .locator('header a[href^="/admin"], footer a[href^="/admin"]')
            .count();
          expect(adminLinks).toBe(0);
        }
      }
    }
  });

  test("dual theme persistence and bilingual switching on homepage & warm-winter", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "load" });

    // Light by default, Vietnamese by default
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.locator("html")).toHaveAttribute("lang", "vi");
    const heroHeading = page.getByRole("heading", { name: "Thắp sáng mùa đông" });
    const heroCta = page.getByRole("link", { name: "Gửi lời chúc ngay" }).nth(1);
    const countdownHeading = page.getByRole("heading", {
      name: "Đếm ngược đến khoảnh khắc bật mí tên thật",
    });
    await expect(heroHeading).toBeVisible();
    await expect(
      page.getByText("00:00 ngày 24/12/2026 (giờ Việt Nam)")
    ).toBeVisible();

    // Above-the-fold check on 1440x900 desktop
    const foldMetrics = await Promise.all([
      heroHeading.boundingBox(),
      heroCta.boundingBox(),
      countdownHeading.boundingBox(),
    ]);
    expect(foldMetrics[0]?.y ?? 9999).toBeLessThan(900);
    expect((foldMetrics[1]?.y ?? 9999) + (foldMetrics[1]?.height ?? 0)).toBeLessThanOrEqual(900);
    expect(foldMetrics[2]?.y ?? 9999).toBeLessThan(900);

    // Snowfall pauses when tab visibilityState becomes hidden
    await expect(page.locator(".wl-snowfall")).toHaveAttribute("data-paused", "false");
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => "hidden",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(page.locator(".wl-snowfall")).toHaveAttribute("data-paused", "true");
    const playState = await page
      .locator(".wl-flake")
      .first()
      .evaluate((el) => getComputedStyle(el).animationPlayState);
    expect(playState).toBe("paused");
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => "visible",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(page.locator(".wl-snowfall")).toHaveAttribute("data-paused", "false");

    await prepareForScreenshot(page);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "home-light-1440.png"),
      fullPage: true,
    });

    // Switch to Dark theme and verify persistence after reload
    await page
      .getByRole("button", { name: /Chuyển sang giao diện tối/i })
      .first()
      .click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    await prepareForScreenshot(page);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "home-dark-1440.png"),
      fullPage: true,
    });

    // Switch to English
    await page.getByRole("button", { name: "EN", exact: true }).first().click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("heading", { name: "Light up the winter" })
    ).toBeVisible();

    // Warm Winter 4 scenes + non-scannable QR placeholder
    await page.goto("/warm-winter", { waitUntil: "networkidle" });
    await expect(
      page.getByText("SAMPLE QR – NOT ACTIVATED")
    ).toBeVisible();
    await prepareForScreenshot(page);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "warm-winter-dark-1440.png"),
      fullPage: true,
    });

    // Switch back to Light & VI for mobile screenshot
    await page
      .getByRole("button", { name: /Switch to light theme/i })
      .first()
      .click();
    await page.getByRole("button", { name: "VI", exact: true }).first().click();
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/", { waitUntil: "networkidle" });
    await prepareForScreenshot(page);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "home-light-360.png"),
      fullPage: true,
    });
  });

  test("wish submission validation, clear confirmation, submit to /received, and direct /received guard", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1024 });

    // Direct navigation to /received must not fabricate success
    await page.goto("/received", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: /Chưa có lời chúc nào vừa được gửi/i })
    ).toBeVisible();

    // Navigate to /send
    await page.goto("/send", { waitUntil: "networkidle" });
    await expect(
      page.getByText(/Quyền riêng tư & thời điểm bật mí/i)
    ).toBeVisible();

    // Submit empty -> validation errors shown
    await page.getByRole("button", { name: "Gửi lời chúc ngay" }).click();
    await expect(page.getByRole("alert").first()).toBeVisible();

    // Fill fields and test Clear draft confirmation modal
    await page.locator('input[name="title"]').fill("Nháp lời chúc");
    await page.getByRole("button", { name: "Xóa thư" }).click();
    await expect(
      page.getByRole("heading", { name: "Xác nhận xóa nội dung?" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Xóa nội dung" }).click();
    await expect(page.locator('input[name="title"]')).toHaveValue("");

    // Fill valid wish with both real names + nicknames + optional personal email
    await page.locator('input[name="title"]').fill("Lời chúc cuối kỳ");
    await page
      .locator('textarea[name="message"]')
      .fill("Chúc cậu thi thật tốt và đón Giáng sinh thật ấm áp.");
    await page.locator('input[name="sender_nickname"]').fill("Nắng Ấm");
    await page.locator('input[name="sender_real_name"]').fill("Lê Minh Quân");
    await page.locator('input[name="recipient_nickname"]').fill("Mưa Đông");
    await page
      .locator('input[name="recipient_real_name"]')
      .fill("Phạm Ngọc Hân");
    await page
      .locator('input[name="recipient_email"]')
      .fill("ngochan.personal@example.test");
    await page.locator('input[name="sender_consent_reveal"]').check();

    await prepareForScreenshot(page);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "send-light-1440.png"),
      fullPage: true,
    });

    await page.getByRole("button", { name: "Gửi lời chúc ngay" }).click();
    await page.waitForURL("**/received");
    await expect(
      page.getByRole("heading", { name: "Chúng tớ đã nhận được lời chúc!" })
    ).toBeVisible();
  });

  test("wish wall nicknames, likes, report modal, and rules page", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await page.setViewportSize({ width: 1440, height: 1024 });
    await page.goto("/wall", { waitUntil: "networkidle" });

    // Before reveal: nicknames only, no real names or emails exposed
    await expect(page.getByText("Nắng Sớm")).toBeVisible();
    await expect(page.getByText("Nguyễn Minh Khôi")).toHaveCount(0);
    await expect(page.getByText("thaovy.fictional@example.test")).toHaveCount(
      0
    );

    await prepareForScreenshot(page);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "wall-light-1440.png"),
      fullPage: true,
    });

    // Like toggle
    const firstLikeBtn = page
      .getByRole("button", { name: /Thả tim lời chúc|Bỏ tim lời chúc/i })
      .first();
    const initialPressed = await firstLikeBtn.getAttribute("aria-pressed");
    await firstLikeBtn.click();
    await expect(firstLikeBtn).toHaveAttribute(
      "aria-pressed",
      initialPressed === "true" ? "false" : "true"
    );

    // Report modal with 5 reasons + required details for 'other'
    await page.getByRole("button", { name: "Báo cáo" }).first().click();
    await expect(
      page.getByRole("heading", { name: "Báo cáo vi phạm" })
    ).toBeVisible();
    await page.locator('input[name="report-reason"][value="other"]').check();
    await page.getByRole("button", { name: "Gửi báo cáo" }).click();
    await expect(
      page.getByText("Vui lòng nhập chi tiết lý do báo cáo.")
    ).toBeVisible();

    await page
      .locator('textarea[name="report-details"]')
      .fill("Nội dung không phù hợp.");
    await page.getByRole("button", { name: "Gửi báo cáo" }).click();
    await expect(
      page.getByRole("heading", { name: "Đã ghi nhận báo cáo của bạn" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Đóng" }).last().click();

    // Rules page
    await page.goto("/rules", { waitUntil: "load" });
    await expect(
      page.getByRole("heading", { name: "Quy tắc & Quyền riêng tư" })
    ).toBeVisible();
  });

  test("admin login error, moderation dashboard, consent status display, and logout", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1024 });

    // Unauthenticated /admin redirects to /admin/login
    await page.goto("/admin", { waitUntil: "networkidle" });
    await page.waitForURL("**/admin/login");

    // Invalid credentials show 401 error
    await page.locator('input[name="username"]').fill("wrong");
    await page.locator('input[name="password"]').fill("wrong");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(
      page.getByText(/Tên đăng nhập hoặc mật khẩu không đúng|Invalid username or password/i)
    ).toBeVisible();

    // Valid mock credentials
    await page.locator('input[name="username"]').fill("admin");
    await page.locator('input[name="password"]').fill("winter-lights-mock");
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await page.waitForURL("**/admin");

    await expect(
      page.getByRole("heading", { name: "Quản lý lời chúc" })
    ).toBeVisible();
    // Shows independent recipient consent status badge
    await expect(
      page.getByText("Chưa yêu cầu xác nhận").first()
    ).toBeVisible();

    // Capture Dark mode screenshot of /admin & mobile 360px /wall
    await page
      .getByRole("button", { name: /Chuyển sang giao diện tối/i })
      .first()
      .click();
    await prepareForScreenshot(page);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "admin-dark-1440.png"),
      fullPage: true,
    });

    // Destructive confirmation on Reject
    await page
      .locator("article")
      .getByRole("button", { name: "Từ chối" })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { name: "Xác nhận thao tác" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Hủy" }).click();

    // Approve pending wish
    await page
      .locator("article")
      .getByRole("button", { name: "Duyệt" })
      .first()
      .click();
    await expect(page.getByText("Không có lời chúc nào trong mục này.")).toBeVisible();

    // Sign out
    await page.getByRole("button", { name: "Đăng xuất" }).click();
    await page.waitForURL("**/admin/login");

    // Mobile 360px Dark screenshot of /wall
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/wall", { waitUntil: "networkidle" });
    await prepareForScreenshot(page);
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, "wall-dark-360.png"),
      fullPage: true,
    });
  });

  test("recipient consent verification page supports confirm and invalid token states", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1024 });

    // Missing token shows clear invalid link state
    await page.goto("/consent", { waitUntil: "networkidle" });
    await expect(
      page.getByRole("heading", { name: "Liên kết xác nhận không hợp lệ" })
    ).toBeVisible();

    // Valid pending mock token displays nicknames & Christmas reveal note (no real names)
    await page.goto("/consent?token=mock-pending-token", {
      waitUntil: "networkidle",
    });
    await expect(
      page.getByRole("heading", {
        name: "Xác nhận hiển thị tên người nhận",
      })
    ).toBeVisible();
    await expect(page.getByText("Sao Đêm")).toBeVisible();
    await expect(page.getByText("Lê Bảo Ngọc")).toHaveCount(0);
    await expect(page.getByText(/00:00 ngày 24\/12\/2026/)).toBeVisible();

    // Confirming consent records verification without revealing before Christmas
    await page
      .getByRole("button", { name: "Đồng ý hiển thị tên vào Giáng sinh" })
      .click();
    await expect(
      page.getByRole("heading", { name: "Đã ghi nhận sự đồng ý của bạn" })
    ).toBeVisible();
  });
});
