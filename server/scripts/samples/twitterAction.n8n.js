import * as gen from "#gen";
import * as act from "#act";
import * as twt from "#actTwitter";
const N8N_ROXANE_URL = 'https://n8n.roxane.one/webhook/459504fa-ac07-4b1f-b335-f8deef0e9718';

await page.goto("https://x.com");
await twt.login(page, path.join("../config.json"));
if (await twt.isLoggedIn(page)) {
    console.log("Logged in twitter");
} else {
    throw new Error("Can not log in twitter");
}

const requestPath = path.join("./request.json");
const requestData = JSON.parse(await fs.readFile(requestPath, "utf-8"));
const postURL = requestData?.URL;
const content = requestData?.content;
const imageURL = requestData?.imageURL;
const comment_task_id = requestData?.comment_task_id;
console.log("Request Data: ", requestData);
console.log("Post URL: ", postURL);
console.log("Content: ", content);
console.log("Image URL: ", imageURL);
console.log("Comment Task ID: ", comment_task_id);
if (postURL) {
    // await page.goto(postURL);
    await twt.findPostURL(page, postURL);
    await act.pause(2000);
    // const xpathReplyTweet = "//button[@data-testId='reply']";
    // await act.click(page, xpathReplyTweet);
    await act.type(page, "//div[@data-testid='tweetTextarea_0']", content);    
}
let imagePath
if (imageURL) {
    imagePath = path.join("attachedImage.jpeg");
    await gen.saveFileFromURL(imageURL, imagePath);
    // --- Select Image from Desktop ---
    console.log(`Attempting to upload image from: ${imagePath}`);
    // Upload file
    console.log("Uploading file...");
    const fileInput = await page.$('input[type="file"]');
    await fileInput.uploadFile(imagePath);
    console.log("File uploaded successfully!");

    // Wait for the image to appear in the composer (optional, but good for stability)
    await page.waitForSelector('div[data-testid="attachments"]', {
        visible: true,
        timeout: 20000,
    });
    console.log("Image preview appeared in composer.");    
}


if (postURL) {
    await act.click(page, "//button/div/span/span[text()='Reply']");
    await act.pause(2000);
} else {
    await act.type(page, "//div[@data-testid='tweetTextarea_0']", content);
    await act.click(page, "//button/div/span/span[text()='Post']");
    await act.pause(2000);
}

await gen.takeScreen(page, path.join("output","result.png"));

if(imageURL){
    await gen.deleteFile(imagePath);
}

if(comment_task_id){
    await twt.postResult(page, path.join("../config.json"), N8N_ROXANE_URL, comment_task_id);
    await act.pause(2000);
}else{
    console.log("No comment task id", comment_task_id);
}
