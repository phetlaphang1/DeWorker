import * as gen from "#gen";
import * as act from "#act";
import * as twt from "#actTwitter";

let round = 0;
// const ACT_RATE = [70, 80, 90];
const ACT_RATE = [40, 60, 80];

// const TIME_FOR_NEXT_ROUND = [60, 240];
const TIME_FOR_NEXT_ROUND = [100, 50];
while (true) {
    try {
        //0. Login to twitter
        await page.goto("https://x.com");
        await twt.login(page, path.join("../config.json"));
        if (await twt.isLoggedIn(page)) {
            console.log("Logged in twitter");
        } else {
            throw new Error("Can not log in twitter");
        }
        //1. Scroll up and down randomly
        await scrollDownAndUpRandomly();
        //2. Select tweet to action randomly
        const tweetIndex = await getTweetRandomly();
        //3. Acion as like, repost, quote, reply randomly
        switch (getActionRandomly(ACT_RATE)) {
            case 0:
                await twt.likeTweetByIndex(page, tweetIndex);
                break;
            case 1:
                await twt.repostTweetByIndex(page, tweetIndex);
                break;
            case 2:
                await twt.quoteTweetByIndex(page, tweetIndex);
                break;
            case 3:
                await twt.replyTweetByIndex(page, tweetIndex);
                break;
            default:
                break;
        }
        act.pause(2000);
        //4. Wait randomly from 1 to 5 mins
        await waitForNextRound(TIME_FOR_NEXT_ROUND);
    } catch (error) {
        await act.pause(120 * 1000)
    }    
}

async function scrollDownAndUpRandomly() {
    await act.pause(2000);
    await act.scrollToEndOfPage(page);
    const moreScrolls = Math.floor(5 * Math.random());
    console.log("Number of next scroll down and up as: " + moreScrolls);
    for (let index = 0; index < moreScrolls; index++) {
        const typeOfScroll = Math.random();
        if (typeOfScroll < 0.5) {
            await act.scrollToEndOfPage(page);
        } else {
            await act.scrollToHomeOfPage(page);
        }
    }
}

async function getTweetRandomly() {
    await act.pause(2000);
    const tweets = await twt.getAllTweetsInPage(page);

    const tweetIndex = Math.floor(tweets.length * Math.random());
    console.log(
        "Selected " + (tweetIndex + 1) + " in total of " + tweets.length + " tweets randomly"
    );
    await twt.getURLOfTweetByIndex(page, tweetIndex);
    return tweetIndex;
}

function getActionRandomly(actRate) {
    const randomNo = Math.floor(100 * Math.random());
    if (randomNo < actRate[0]) {
        console.log("Choose action as 'like' randomly");
        return 0; //like
    } else {
        if (randomNo < actRate[1]) {
            console.log("Choose action as 'repost' randomly");
            return 1; //repost
        } else {
            if (randomNo < actRate[2]) {
                console.log("Choose action as 'quote' randomly");
                return 2; //quote
            } else {
                console.log("Choose action as 'reply' randomly");
                return 3; //reply
            }
        }
    }
}

async function waitForNextRound(timeForNextRound) {
    await act.pause(2000);
    await act.scrollToHomeOfPage(page);
    const waitingTime = timeForNextRound[0] + Math.floor(timeForNextRound[1] * Math.random());
    console.log("Waiting for next round in " + waitingTime + " seconds...");
    await act.pause(waitingTime * 1000);
    page.goto("https://x.com");
}
