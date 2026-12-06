import fs from "node:fs";
import path from "node:path";
import { expect, test } from "@playwright/test";

const SCREENSHOT_DIR = path.resolve(process.cwd(), "test-results/screenshots");

const VIEWPORTS = [
  { width: 360, height: 800, isDesktop: false },
  { width: 390, height: 844, isDesktop: false },
  { width: 1440, height: 1024, isDesktop: true },
] as const;

const ROUTES = [
  { route: "/", slug: "home" },
  { route: "/dev/components", slug: "dev-components" },
] as const;

test.describe("TIP-03 layout, snowfall, a11y, and screenshots", () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  for (const { route, slug } of ROUTES) {
    for (const vp of VIEWPORTS) {
      test(`${route} renders without overflow at ${vp.width}px`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(route, { waitUntil: "networkidle" });

        // No horizontal overflow
        const hasOverflow = await page.evaluate(() => {
          return (
            document.documentElement.scrollWidth > window.innerWidth
          );
        });
        expect(hasOverflow).toBe(false);

        // Header wordmark visible (skip hidden responsive variant)
        await expect(
          page.getByText("VNU-IS", { exact: true }).locator("visible=true").first()
        ).toBeVisible();

        if (vp.isDesktop) {
          await expect(
            page.getByRole("navigation", { name: /Điều hướng chính|Main navigation/i })
          ).toBeVisible();
        } else {
          const openBtn = page.getByRole("button", {
            name: /Mở menu|Open menu/i,
          });
          await expect(openBtn).toBeVisible();
          await expect(openBtn).toHaveAttribute("aria-expanded", "false");
          await openBtn.click();
          const closeBtn = page.getByRole("button", {
            name: /Đóng menu|Close menu/i,
          });
          await expect(closeBtn).toHaveAttribute("aria-expanded", "true");
          // Close menu before screenshot
          await closeBtn.click();
          await expect(openBtn).toHaveAttribute("aria-expanded", "false");
        }

        // Snowfall count & pointer-events: none
        const snowfall = page.locator(".wl-snowfall");
        await expect(snowfall).toHaveCount(1);
        const pointerEvents = await snowfall.evaluate(
          (el) => getComputedStyle(el).pointerEvents
        );
        expect(pointerEvents).toBe("none");

        const flakeCount = await page.locator(".wl-flake").count();
        if (vp.width >= 768) {
          expect(flakeCount).toBeLessThanOrEqual(24);
          expect(flakeCount).toBe(24);
        } else {
          expect(flakeCount).toBeGreaterThanOrEqual(12);
          expect(flakeCount).toBeLessThanOrEqual(16);
        }

        // Scroll through page so whileInView reveals and below-fold images render before fullPage screenshot
        await page.evaluate(async () => {
          const step = Math.max(300, Math.floor(window.innerHeight * 0.7));
          for (let y = 0; y <= document.body.scrollHeight; y += step) {
            window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 80));
          }
          window.scrollTo(0, 0);
        });
        await page.waitForTimeout(450);

        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `${slug}-${vp.width}.png`),
          fullPage: true,
        });
      });
    }
  }

  test("respects prefers-reduced-motion, keyboard skip link, and bilingual toggle", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 1024 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/", { waitUntil: "networkidle" });

    // Snowfall hidden under reduced motion
    await expect(page.locator(".wl-snowfall")).toBeHidden();

    // Keyboard: first Tab focuses skip link
    await page.keyboard.press("Tab");
    const skipLink = page.getByRole("link", {
      name: /Bỏ qua đến nội dung chính/i,
    });
    await expect(skipLink).toBeFocused();

    // Language toggle switches html[lang] and navigation copy to English
    await page.getByRole("button", { name: "EN", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await expect(
      page.getByRole("link", { name: "Wish wall", exact: true })
    ).toBeVisible();
  });
});
