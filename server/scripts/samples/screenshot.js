// Browser Automation Script for Profile 19
await page.goto("https://example.com");
console.log("Page title:", await page.title());

await page.screenshot({
    path: "output/screenshot-19.png",
    fullPage: true,
});
console.log("Screenshot saved successfully!");
