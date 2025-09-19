import { Page } from "puppeteer";
import * as gen from "../gen.js";
import * as act from "../act.js";
import * as twt from "./actTwitter.js";
import * as scriptConfig from "../config";

const default_post_url = "https://x.com/uJMBP4jQ3YvGwN/status/1968865501913776480";
const default_type = "VIEW";

export interface InteractingConfig {
    type: string;
    profile: twt.Profile;
    task: {
        request: any;
    };
}

export interface InteractingRequest {
    URL: string;
    Type: string;
}

export interface InteractingResult {
    post_author: string;
    post_content?: string;
    post_image_url?: string[];
    post_time?: string;
}

let req: InteractingRequest = {
    URL: "",
    Type: ""
};

let res: InteractingResult = {
    post_author: ""
};

export async function execute(page: Page, config: InteractingConfig): Promise<InteractingResult> {
    // Before
    setupRes(config);
    await twt.loginTwitter(page, config);

    // Body
    await page.goto(req.URL);
    switch (req.Type) {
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
            console.log("Invalid type: " + req.Type);
            break;
    }

    await act.pause(3000);
    return res;
}

function setupRes(config: InteractingConfig): void {
    if(config.type == "task"){
        req = gen.getRequestFromConfig(config) as InteractingRequest;
    }else{
        req.URL = default_post_url;
        req.Type = default_type;
    }

    const info = twt.getInfoFromPostURL(req.URL);
    res.post_author = info ? info.username : "";
}

