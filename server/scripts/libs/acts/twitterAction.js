import * as gen from "#gen";
import * as act from "#act";
import * as twt from "#actTwitter";
import fs from "fs/promises";

const N8N_ROXANE_URL = 'https://n8n.roxane.one/webhook/459504fa-ac07-4b1f-b335-f8deef0e9718';

export async function twtAction(page, path){
    if (await twt.login(page, path.join("../config.json"))){    
        console.log("Logged in twitter");
    } else {
        throw new Error("Can not log in twitter");
    }

    const req = await getRequestInfo(path.join("./request.json")); 
    if (req.postURL) {
        await twt.findPostURL(page, req.postURL);
        await act.pause(2000);
        await act.type(page, "//div[@data-testid='tweetTextarea_0']", req.content);    
    }
    let imagePath = null;    
    if (req.imageURL) {
        imagePath = path.join("attachedImage.jpeg");
        await gen.saveFileFromURL(req.imageURL, imagePath);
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

    if (req.postURL) {
        await act.click(page, "//button/div/span/span[text()='Reply']");
        await act.pause(2000);
    } else {
        await act.type(page, "//div[@data-testid='tweetTextarea_0']", req.content);
        await act.click(page, "//button/div/span/span[text()='Post']");
        await act.pause(2000);
    }

    await gen.takeScreen(page, path.join("output","result.png"));

    if(req.imageURL){
        await gen.deleteFile(imagePath);
    }
     
    if(req.comment_task_id){                  
        const [twitterUsername, twitterEmail, twitterPassword, twitter2FA, cookies] = await twt.getTwitterAccount(path.join("../config.json")); 
        console.log("Twitter Username: ", twitterUsername);
        const xpath = `//a[contains(@href,'${twitterUsername}/status')]`;
        const postURL = await act.getAttribute(page, xpath, "href");        
        console.log("Post URL: ", postURL);
        if(postURL){
            await twt.postResult(postURL, N8N_ROXANE_URL, req.comment_task_id);
            await act.pause(2000);
        }else{
            console.log("Post URL not found");
        }
        
    }else{
        console.log("No comment task id", req.comment_task_id);
    }
}

async function getRequestInfo(requestPath){
    const requestData = JSON.parse(await fs.readFile(requestPath, "utf-8"));
    const postURL = requestData?.URL;
    const content = requestData?.content;
    const imageURL = requestData?.imageURL;
    const comment_task_id = requestData?.comment_task_id;
    const requestInfo = {
        postURL: postURL,
        content: content,
        imageURL: imageURL,
        comment_task_id: comment_task_id,
    };
    return requestInfo;
}
