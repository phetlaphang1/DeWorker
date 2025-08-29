import * as gen from "#gen";
import * as act from "#act";
import * as twt from "#actTwitter";

let res = {
  post_url: "",
  post_author: "",
  post_content: "",    
  post_image_url: [],
  post_time: "",
  action: "update_x_post",  
};

// const default_post_url = "https://x.com/0xJaehaerys/status/1960051628129865918";
const default_post_url = "https://x.com/TheOneandOmsy/status/1960483742083903592";

export async function twtReading(page, config){         
    // Before     
    setupRes(config);
    await twt.loginTwitter(page, config);
    
    // Body
    await page.goto(res.post_url);
    await readContentOfPost(page);
               
    await gen.updateResult(res, "twitterReading.json");
    return res;

    // After            
    // const N8N_ROXANE_URL = 'https://n8n.roxane.one/webhook/459504fa-ac07-4b1f-b335-f8deef0e9718';                               
    // return await gen.postToWebhook(N8N_ROXANE_URL, res);

    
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
    console.log(xpathPostTime);
    await page.waitForSelector("::-p-xpath(" + xpathPostText + ")");
    res.post_content = await act.getAttribute(page, xpathPostText,"innerText");
    res.post_image_url = await act.getAttributes(page, xpathPostImge,"src");
    // res.post_time = await act.getAttribute(page, xpathPostTime,"datetime");
    res.post_time = await act.getAttribute(page, xpathPostTime,"innerText");
    
}