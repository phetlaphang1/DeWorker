import * as gen from "#gen";
import * as act from "#act";
import * as twt from "#actTwitter";


const default_post_url = "https://x.com/eyishazyer/status/1961395568712012122";
const default_type = "LIKE";
let req = {}; 
export async function execute(page, config) {     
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

function setupRes(config){
    if(config.type == "task"){
        req = gen.getRequestFromConfig(config);
    }else{
        req.post_url = default_post_url;
        req.type = default_type;
    }

    res.post_author = (twt.getInfoFromPostURL(res.post_url)).username;
}

async function readContentOfPost(page) {           
    const info = twt.getInfoFromPostURL(res.post_url);
    const xpathPostNotExist = "//span[text()='Hmm...this page doesn’t exist. Try searching for something else.']";
    const xpathPost = "//div[div[div[div[div[div[a[contains(@href,'/status/" + info.postId + "')]]]]]]]";
    const xpathPostText = xpathPost + "//div[@data-testid='tweetText']";
    const xpathPostRichText = xpathPost + "//div[@data-testid='twitterArticleRichTextView']";
    const xpathPostImge = xpathPost + "//img[contains(@src,'twimg.com/media')]";  
    const xpathPostTime = xpathPost + "//a[contains(@href,'/status/" +  info.postId + "')]/time";
    
    let tweetTextDiv;

    if(await act.waitForTrueElement(page, 30, xpathPostNotExist, xpathPost)){
        throw new Error("Post " + res.post_url + " does not exist");
    }

    if(await act.waitForTrueElement(page, 30, xpathPostText, xpathPostRichText)){
            // res.post_content = await act.getAttribute(page, xpathPostText, "innerText");
            tweetTextDiv = await act.getElement(page, xpathPostText);
            if (tweetTextDiv) {
                const combinedText = await page.evaluate((el) => {
              // Find all direct children that are span or img tags
              const elements = Array.from(el.children);
              let extractedText = '';
        
              elements.forEach(child => {
                if (child.tagName === 'SPAN') {
                  // Add text from span element
                  extractedText += child.textContent.trim() + ' ';
                } else if (child.tagName === 'IMG') {
                  // Add alt attribute from img element
                  const altText = child.getAttribute('alt');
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