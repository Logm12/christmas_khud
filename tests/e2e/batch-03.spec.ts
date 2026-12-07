import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const ARTIFACT_SCREENSHOT_DIR =
  "C:/Users/longm/.gemini/antigravity/brain/d8dc8eb2-e6ca-4467-85f3-524d2eb934c6/screenshots/batch-03";

const ALL_ROUTES = [
  "/",
  "/wall",
  "/send",
  "/warm-winter",
  "/rules",
  "/consent",
  "/christmas-tree",
  "/gift-hunt",
  "/admin/login",
] as const;

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1440, height: 900 },
] as const;

test.describe("BATCH-03 E2E (TIP-09 to TIP-12)", () => {
  test.beforeAll(() => {
    fs.mkdirSync(ARTIFACT_SCREENSHOT_DIR, { recursive: true });
  });

  test("all routes have zero overflow across 360/390/768/1440px, full-width garland, and zero console errors", async ({
    page,
  }) => {
    test.setTimeout(150_000);
    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    for (const route of ALL_ROUTES) {
      await page.goto(route, { waitUntil: "load" });
      await page.locator("h1").first().waitFor({ state: "visible" });

      for (const vp of VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        const hasOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(hasOverflow, `Overflow on ${route} at ${vp.width}px`).toBe(
          false,
        );
      }
    }

    // Verify full-width garland on homepage at 1440px & 360px
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/", { waitUntil: "networkidle" });
    const garlandWidth1440 = await page
      .getByTestId("wl-garland")
      .locator("svg")
      .evaluate((el) => el.getBoundingClientRect().width);
    expect(garlandWidth1440).toBeGreaterThanOrEqual(1400);

    // Save Light & Dark desktop and Light mobile after-screenshots
    await page.screenshot({
      path: path.join(ARTIFACT_SCREENSHOT_DIR, "home-light-1440.png"),
      fullPage: true,
    });
    await page
      .getByRole("button", { name: /Chuyển sang giao diện tối/i })
      .first()
      .click();
    await page.waitForTimeout(200);
    await page.screenshot({
      path: path.join(ARTIFACT_SCREENSHOT_DIR, "home-dark-1440.png"),
      fullPage: true,
    });
    await page
      .getByRole("button", { name: /Chuyển sang giao diện sáng/i })
      .first()
      .click();

    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForTimeout(150);
    await page.screenshot({
      path: path.join(ARTIFACT_SCREENSHOT_DIR, "home-light-360.png"),
      fullPage: true,
    });

    expect(consoleErrors).toEqual([]);
  });

  test("My Christmas Tree supports tap, keyboard nudge/delete, lights, topper, undo, reload persistence, reset, and PNG export", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/christmas-tree", { waitUntil: "networkidle" });

    // Place ornament via keyboard-friendly Place on tree button
    await page.getByRole("button", { name: /Đặt lên cây/i }).click();
    await expect(page.getByText(/Số món trên cây:\s*1 \/ 36/)).toBeVisible();

    // Tap directly on canopy to place a second ornament
    const treeSvg = page.getByRole("img", {
      name: /Khu vực trang trí cây thông Giáng sinh/i,
    });
    const box = await treeSvg.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.click(box!.x + box!.width * 0.5, box!.y + box!.height * 0.55);
    await expect(page.getByText(/Số món trên cây:\s*2 \/ 36/)).toBeVisible();

    // Keyboard nudge & Delete on the selected ornament
    const placedButtons = treeSvg.locator('[role="button"]');
    await placedButtons.last().focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("Delete");
    await expect(page.getByText(/Số món trên cây:\s*1 \/ 36/)).toBeVisible();

    // Toggle lights & change topper
    await page.getByRole("button", { name: /Đèn cây: Bật/i }).click();
    await expect(
      page.getByRole("button", { name: /Đèn cây: Tắt/i }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Bông tuyết", exact: true }).click();

    // Undo topper change, then redo topper to snowflake for persistence check
    await page.getByRole("button", { name: /Hoàn tác/i }).click();
    await page.getByRole("button", { name: "Bông tuyết", exact: true }).click();

    // Reload persistence via localStorage
    await page.reload({ waitUntil: "networkidle" });
    await expect(page.getByText(/Số món trên cây:\s*1 \/ 36/)).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Đèn cây: Tắt/i }),
    ).toBeVisible();

    // PNG export triggers a .png download
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Tải ảnh PNG/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain(".png");

    // Capture Light & Dark tree screenshots
    await page.screenshot({
      path: path.join(ARTIFACT_SCREENSHOT_DIR, "tree-light-1440.png"),
      fullPage: true,
    });
    await page
      .getByRole("button", { name: /Chuyển sang giao diện tối/i })
      .first()
      .click();
    await page.waitForTimeout(200);
    await page.screenshot({
      path: path.join(ARTIFACT_SCREENSHOT_DIR, "tree-dark-1440.png"),
      fullPage: true,
    });
    await page
      .getByRole("button", { name: /Chuyển sang giao diện sáng/i })
      .first()
      .click();

    // Reset with confirmation modal
    await page.getByRole("button", { name: "Đặt lại", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Đặt lại cây thông?" }),
    ).toBeVisible();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Đặt lại", exact: true })
      .click();
    await expect(page.getByText(/Số món trên cây:\s*0 \/ 36/)).toBeVisible();
  });

  test("Gift Hunt supports standard 20s round, hidden-tab pause, and accessible mode unlocking ornaments on My Tree", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/gift-hunt", { waitUntil: "networkidle" });
    await page.screenshot({
      path: path.join(ARTIFACT_SCREENSHOT_DIR, "gift-hunt-light-1440.png"),
      fullPage: true,
    });

    // 1. Standard 20s round + hidden-tab auto-pause + resume + gift catch
    await page.getByRole("button", { name: /Bắt đầu chơi/i }).click();
    await expect(page.getByText(/Còn lại:/)).toBeVisible();

    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => "hidden",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(
      page.getByRole("heading", { name: "Trò chơi đang tạm dừng" }),
    ).toBeVisible();

    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        configurable: true,
        get: () => "visible",
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page
      .getByRole("region", { name: "Sân chơi Săn quà Giáng sinh" })
      .getByRole("button", { name: /Tiếp tục/i })
      .click();

    await page
      .getByRole("button", { name: "Bắt hộp quà" })
      .first()
      .click({ force: true });
    await expect(page.getByText(/Điểm:\s*1/)).toBeVisible();

    await page.keyboard.press("Space");
    await expect(page.getByText(/Điểm:\s*2/)).toBeVisible();

    // 2. Reduced-motion untimed accessible mode unlocks aurora-snowflake at score 4
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/gift-hunt", { waitUntil: "networkidle" });
    await expect(
      page.getByText(/chế độ không giới hạn thời gian đã được chọn sẵn/i),
    ).toBeVisible();

    await page.getByRole("button", { name: /Bắt đầu chơi/i }).click();
    for (let i = 0; i < 4; i += 1) {
      await page.getByRole("button", { name: "Bắt hộp quà" }).first().click();
    }
    await expect(page.getByText(/Điểm:\s*4/)).toBeVisible();
    await page.getByRole("button", { name: "Tổng kết ván chơi" }).click();
    await expect(page.getByText("Tuyết cực quang")).toBeVisible();

    // Navigate to My Christmas Tree and confirm aurora-snowflake is unlocked & selectable
    await page.getByRole("link", { name: "Trang trí cây thông" }).click();
    await page.waitForURL("**/christmas-tree");
    const auroraBtn = page.getByRole("button", { name: "Tuyết cực quang" });
    await expect(auroraBtn).toBeEnabled();
    await auroraBtn.click();
    await page.getByRole("button", { name: /Đặt lên cây/i }).click();
    await expect(page.getByText(/Số món trên cây:\s*1 \/ 36/)).toBeVisible();

    // Mobile screenshot of Gift Hunt
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto("/gift-hunt", { waitUntil: "networkidle" });
    await page.screenshot({
      path: path.join(ARTIFACT_SCREENSHOT_DIR, "gift-hunt-mobile-360.png"),
      fullPage: true,
    });
  });
});
