import * as gen from "#gen";
import * as act from "#act";
import * as twt from "#actTwitter";
let round = 0;
// const ACT_RATE = [70, 80, 90];
const ACT_RATE = [10, 60, 80];
// const TIME_FOR_NEXT_ROUND = [60, 240];
const TIME_FOR_NEXT_ROUND = [1, 2];
//await gen.loadCookieFromConfig(page, path.join("config.json"));
await page.goto("https://www.youtube.com/@CNN/videos");
await act.pause (2000);
while (true) {
      await act.scrollToEndOfPage(page);
      await act.pause (2000);
}