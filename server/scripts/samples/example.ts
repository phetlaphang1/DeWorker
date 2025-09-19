import { Page } from "puppeteer";

interface Profile {
    id: string;
}

// The page and profile parameters are available in the script context
declare const page: Page;
declare const profile: Profile;

(async () => {
    await page.goto("https://example.com");
    console.log("Page title:", await page.title());

    await page.screenshot({
      path: `output/screenshot-${profile.id}.png`,
      fullPage: true,
    });
    console.log("Screenshot saved successfully!");
})();