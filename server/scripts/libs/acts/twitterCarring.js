import * as gen from "#gen";
import * as act from "#act";
import * as roxaneAI from "#rai";
import * as twt from "#actTwitter";
import { error } from "console";

const ACT_RATE = [40, 60, 80];

// const TIME_FOR_NEXT_ROUND = [60, 240];
const TIME_FOR_NEXT_ROUND = [10, 5];

export async function twitterCarring(page, path){     
    // Before 
    if (! await twt.login(page, path.join("../config.json"))) {
        throw new Error("Can not log in twitter");
    }

    // Body
    //1. Scroll up and down randomly
    await scrollDownAndUpRandomly(page);
    //2. Select tweet to action randomly
    const postURL = await selectTweetRandomly(page);   
    //3. Acion as like, repost, quote, reply randomly
switch (getActionRandomly(ACT_RATE)) {
        case 0:
            await likeTweetByPostURL(page);
            break;
        case 1:
            await repostTweetByPostURL(page);
            break;
        case 2:
            await quoteTweetByPostURL(page);
            break;
        case 3:
            await replyTweetByPostURL(page);
            break;
        default:
            break;
    }
    //4. Wait for next round
    await waitForNextRound(page, TIME_FOR_NEXT_ROUND);   
        
    // After
    // await gen.takeScreen(page, path.join("output","result.png"));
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

function updateResult(){

}

async function scrollDownAndUpRandomly(page) {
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

async function selectTweetRandomly(page) {
    await act.pause (3000);
    const xpathTweet = "//a[contains(@href,'/status/') and time]"
    const elements = await page.$$("xpath/" + xpathTweet);
    console.log(elements.length);
    const tweetIndex = Math.floor(elements.length * Math.random());
    // const tweetPost = await act.getElement(page, xpathTweet, tweetIndex);
    const tweetPost = elements[tweetIndex];
    const propertyHandle = await tweetPost.getProperty("href");
    const postURL = await propertyHandle.jsonValue();
    await tweetPost.click();

    // const postURL = await tweetPost.getAttribute("href");
    
    await act.pause(3000);
    if (postURL == (await page.url())){
        console.log(postURL);
        return postURL;
    };
    return null;

    // await act.pause(2000);
    // const tweets = await twt.getAllTweetsInPage(page);

    // const tweetIndex = Math.floor(tweets.length * Math.random());
    // console.log(
    //     "Selected " + (tweetIndex + 1) + " in total of " + tweets.length + " tweets randomly"
    // );
    // const postURL = await twt.getURLOfTweetByIndex(page, tweetIndex);
    // await page.goto(postURL);
    // return postURL;
}

async function waitForNextRound(page, timeForNextRound) {
    await act.pause(2000);
    await act.scrollToHomeOfPage(page);    
    const waitingTime = timeForNextRound[0] + Math.floor(timeForNextRound[1] * Math.random());    
    console.log("Waiting for next round in " + waitingTime + " seconds...");
    await act.pause(waitingTime * 1000);
}


export async function likeTweetByPostURL(page) {
    const xpathLikeTweet = "//div[div[@data-testid='inline_reply_offscreen']]//button[@data-testid='like']";
    await act.click(page, xpathLikeTweet);
    await act.pause(1000);
}

export async function repostTweetByPostURL(page) {
    const xpathRetweetTweet = "//div[div[@data-testid='inline_reply_offscreen']]//button[@data-testid='retweet']";
    const xpathRepostTweet = "//span[text()='Repost']";

    await act.click(page, xpathRetweetTweet);
    await act.click(page, xpathRepostTweet);
    await act.pause(1000);
}

export async function quoteTweetByPostURL(page) {
    const xpathTweetText = "//div[div[@data-testid='inline_reply_offscreen']]//div[@data-testid='tweetText']";
    const xpathRetweetTweet = "//div[div[@data-testid='inline_reply_offscreen']]//button[@data-testid='retweet']";
    const xpathQuoteTweet = "//span[text()='Quote']";
    const xpathComment = "//div[div[text()='Add a comment']]";
    const tweetText = await act.getAttribute(page, xpathTweetText,"innerText");
    await act.click(page, xpathRetweetTweet);
    await act.click(page, xpathQuoteTweet);    
    
    const comment = await roxaneAI.getCommentByAI(tweetText);
    if(comment){
        await act.type(page, xpathComment, comment);
        await act.click(
            page,
            "//button[@data-testid='tweetButton']/div/span/span[text()='Post']",
        );
        await act.pause(1000);
    }else{
        throw error("Can not get comment from AI");
    }
    
}

export async function replyTweetByPostURL(page) {
    const xpathTweetText = "//div[div[@data-testid='inline_reply_offscreen']]//div[@data-testid='tweetText']";
    const xpathReplyTweet = "//button[@data-testId='reply']";
    const tweetText = await act.getAttribute(page, xpathTweetText,"innerText");
    await act.click(page, xpathReplyTweet);    
    const reply = await roxaneAI.getCommentByAI(tweetText);
    await act.type(page, "//div[@data-testid='tweetTextarea_0']", reply);
    await act.click(page, "//button/div/span/span[text()='Reply']");
    await act.pause(1000);
}
