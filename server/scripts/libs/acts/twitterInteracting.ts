import { Page } from "puppeteer";
import * as gen from "../gen.js";
import * as act from "../act.js";
import * as twt from "./actTwitter.js";
import * as scriptConfig from "../config";

const default_post_url = "https://x.com/eyishazyer/status/1961395568712012122";
const default_type = "LIKE";

export interface InteractingConfig {
    type: string;
    profile: twt.Profile;
    task: {
        request: any;
    };
}

export interface InteractingRequest {
    post_url: string;
    type: string;
}

export interface InteractingResult {
    post_author: string;
    post_content?: string;
    post_image_url?: string[];
    post_time?: string;
}

let req: InteractingRequest = {
    post_url: "",
    type: ""
};

let res: InteractingResult = {
    post_author: ""
};

export async function execute(page: Page, config: InteractingConfig): Promise<InteractingResult> {
    // Before
    setupRes(config);
    await twt.loginTwitter(page, config);

    // Body
    await page.goto(req.post_url);
    switch (req.type) {
        case "VIEW":
            await twt.viewTweet(page);
            break;
        case "LIKE":
            await twt.likeTweet(page);
            break;
        case "REPOST":
            await twt.repostTweet(page);
            break;
        default:
            break;
    }

    return res;
}

function setupRes(config: InteractingConfig): void {
    if(config.type == "task"){
        req = gen.getRequestFromConfig(config) as InteractingRequest;
    }else{
        req.post_url = default_post_url;
        req.type = default_type;
    }

    const info = twt.getInfoFromPostURL(req.post_url);
    res.post_author = info ? info.username : "";
}

async function readContentOfPost(page: Page): Promise<void> {
    const info = twt.getInfoFromPostURL(req.post_url);
    if (!info) {
        throw new Error("Invalid post URL: " + req.post_url);
    }

    const xpathPostNotExist = "//span[text()='Hmm...this page doesn't exist. Try searching for something else.']";
    const xpathPost = "//div[div[div[div[div[div[a[contains(@href,'/status/" + info.postId + "')]]]]]]]";
    const xpathPostText = xpathPost + "//div[@data-testid='tweetText']";
    const xpathPostRichText = xpathPost + "//div[@data-testid='twitterArticleRichTextView']";
    const xpathPostImge = xpathPost + "//img[contains(@src,'twimg.com/media')]";
    const xpathPostTime = xpathPost + "//a[contains(@href,'/status/" +  info.postId + "')]/time";

    if(await act.waitForTrueElement(page, 30, xpathPostNotExist, xpathPost)){
        throw new Error("Post " + req.post_url + " does not exist");
    }

    if(await act.waitForTrueElement(page, 30, xpathPostText, xpathPostRichText)){
        // res.post_content = await act.getAttribute(page, xpathPostText, "innerText");
        const tweetTextDiv = await act.getElement(page, xpathPostText);
        if (tweetTextDiv) {
            const combinedText = await page.evaluate((el) => {
                // Find all direct children that are span or img tags
                const elements = Array.from(el.children);
                let extractedText = '';

                elements.forEach((child: Element) => {
                    if (child.tagName === 'SPAN') {
                        // Add text from span element
                        extractedText += child.textContent?.trim() + ' ';
                    } else if (child.tagName === 'IMG') {
                        // Add alt attribute from img element
                        const altText = (child as HTMLImageElement).getAttribute('alt');
                        if (altText) {
                            extractedText += altText + ' ';
                        }
                    }
                });
                return extractedText.trim();
            }, tweetTextDiv);

            console.log(combinedText);
            res.post_content = combinedText;
        } else {
            console.log('Tweet text div not found.');
        }
    }else{
        res.post_content = await act.getAttribute(page, xpathPostRichText, "innerText");
        // tweetTextDiv = await act.getElement(page, xpathPostRichText);
    }


    res.post_image_url = await act.getAttributes(page, xpathPostImge,"src");
    res.post_time = await act.getAttribute(page, xpathPostTime,"innerText");
}