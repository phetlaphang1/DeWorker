import * as gen from "#gen";
import * as act from "#act";
import * as twt from "#actTwitter";

const default_post_url = "";
let res = {}; 
export async function twtReading(page, config){         
    // Before     
    setupRes(config);
    await twt.loginTwitter(page, config);
    
    // Body
    await page.goto(res.post_url);
    await readContentOfPost(page);
               
    await gen.updateResult(res, "twitterReading.json");   

    // After            
    const N8N_ROXANE_URL = 'https://n8n.roxane.one/webhook/459504fa-ac07-4b1f-b335-f8deef0e9718';                               
    res.post_result = await gen.postToWebhook(N8N_ROXANE_URL, res);
    
    return res;
}

function setupRes(config){
    if(config.type == "task"){
        res.post_url = config.task.request.URL; 
    }else{
        res.post_url = default_post_url;
    }
    res.post_author = (twt.getInfoFromPostURL(res.post_url)).username;
}

async function readContentOfPost(page) {       
    const xpathPostText = "//div[div[@data-testid='inline_reply_offscreen']]/article/div/div/div[3]";
    const xpathPostImge = xpathPostText + "//img[contains(@src,'twimg.com/media')]";        
    const xpathPostTime = xpathPostText + "//a[@href='" + res.post_url.replace("https://x.com", "")+ "']/time";
    await page.waitForSelector("::-p-xpath(" + xpathPostText + ")");
    res.post_content = await act.getAttribute(page, xpathPostText,"innerText");
    res.post_image_url = await act.getAttributes(page, xpathPostImge,"src");
    // res.post_time = await act.getAttribute(page, xpathPostTime,"datetime");
    res.post_time = await act.getAttribute(page, xpathPostTime,"innerText");

}