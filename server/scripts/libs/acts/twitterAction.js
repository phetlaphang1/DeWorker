import * as gen from "#gen";
import * as act from "#act";
import * as twt from "#actTwitter";
import fs from "fs/promises";
let res = {};
export async function twtAction(page, path){
    
    // Before 
    const req = await getRequestInfo(path);   
    await twt.login(page, path.join("../config.json"));

    // Body    
    await findPost(page, req.postURL);
    await uploadImage(page, req.imageURL);
    await replyOrPostContent(page, req.postURL, req.content);    

    
    await finishScript(page, path, req.content, req.imageURL);
    
    // After        
    await postResultToN8N();    
    await postToTaskCenter();    
}

async function getRequestInfo(path){
    const [twitterUsername, twitterEmail, twitterPassword, twitter2FA, cookies] = await twt.getTwitterAccount(path.join("../config.json"));     
    const requestPath = path.join("./request.json");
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

    res.account = twitterUsername;
    res.taskId = extractTaskId(requestPath);
    console.log("Task ID: ", res.taskId);
    res.comment_task_id = comment_task_id;
    return requestInfo;
}

async function findPost(page, postURL){
    if (postURL) {
        if(!await twt.findPostURL(page, postURL)){
          await page.goto(postURL);          
        }        
    }
}



async function uploadImage(page, imageURL){
    if (imageURL) {
        await gen.saveFileFromURL(req.imageURL, path.join("attachedImage.jpeg"));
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
}

async function replyOrPostContent(page, postURL, content){
  const xpathPostedURL = `//span[text()='${content}']`
  if(await act.checkElement(page, xpathPostedURL )){
    await act.click(page, xpathPostedURL);
    await act.pause(2000);
    res.newPostURL = await page.url();
    console.log("New URL is arealdy posted: ", res.newPostURL);
    return;
  }
  if (postURL) {    
    await act.type(page, "//div[@data-testid='tweetTextarea_0']", content);
    await page.keyboard.press('Enter');
    await act.pause(2000);            
    await act.click(page, "//button/div/span/span[text()='Reply']") 
    
  } else {
    await act.type(page, "//div[@data-testid='tweetTextarea_0']", content);
    await page.keyboard.press('Enter');
    await act.pause(2000);            
    await act.click(page, "//button/div/span/span[text()='Post']");        
  }

  
  
  const response = await page.waitForResponse(response => response.url().includes("CreateTweet"));
  const responseBody = await response.json();
  try{
    postId = responseBody.data.create_tweet.tweet_results.result.rest_id;  
    console.log("Post ID: ", postId);
    res.newPostURL = `https://twitter.com/${res.account}/status/${postId}`;
  }catch(error){
    message = responseBody.errors.message;
    console.log("Post ID not found", message);    
  }        
  
}

async function finishScript(page, path,account,  content, imageURL){    
    // console.log("Check  Reply");
    // await act.click(page, `//a[@href='/${account}']`);
    // await act.pause(2000);
    // await act.click(page, "//span[text()='Replies']");
    // await act.pause(2000);
    // // await page.goto("https://twitter.com/" + account + "/with_replies");
    // const xpath = `//div[div[div[span[text()='${content}']]]]//a[contains(@href,'${account}/status')]`;

    // await act.waitForTrueElement(page, 20, xpath);        
    // res.newPostURL = await act.getAttribute(page, xpath, "href");   
    await gen.takeScreen(page, path.join("output","result.png"));  
    console.log("New Post URL: ", res.newPostURL);
    if(imageURL){
        await gen.deleteFile(path.join("attachedImage.jpeg"));
    }
}

async function postResultToN8N(){
    if(res.comment_task_id){    
        const N8N_ROXANE_URL = 'https://n8n.roxane.one/webhook/459504fa-ac07-4b1f-b335-f8deef0e9718';                      
        if(res.newPostURL){
            const result  = await twt.postResult(res.newPostURL, N8N_ROXANE_URL, res.comment_task_id);
            console.log("Result: ", result);
            res.postResultToN8N = result;
        }else{
            console.log("Post URL not found");
        }        
    }
}

async function postToTaskCenter(){    
    if (process.env.TASK_CENTER_URL) {
        try {
          const apiKey = process.env.TASK_CENTER_API_KEY;
          const userId = process.env.TASK_CENTER_USER_ID;
          if (!apiKey) {
            return;
          }      
          
          const account =  await twt.extractUserFromURL(res.newPostURL);
          let status = "FAIL";
          if (res.newPostURL) {
            if(res.postResultToN8N.success == 'true'){
                status = "PASS";
            }
          }

          const socialAccount = {            
            type: "TWITTER",
            account: account.username,
            userId: parseInt(userId),
            taskId: parseInt(res.taskId),
            scriptId: 10,
            actionType: "REPLY",
            postURL: res.newPostURL,
            status: status,
            result: JSON.stringify(res),                 
          }
        
          console.log("result", socialAccount.result);
          console.log("socialAccount", socialAccount);
          const updateUrl = `${process.env.TASK_CENTER_URL}/api/social-accounts`;
          console.log("Updating task to center.....", updateUrl)
          const updateResult = await fetch(updateUrl, {
            method: 'POST',
            headers: {
              'api-key': apiKey,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(socialAccount),
          });
          if (!updateResult.ok) {
            throw new Error(`Failed to update social account in Task Center: ${updateResult.status}`);
          }
        } catch (error) {
          console.error(`Error happened when update social account in Task Center:`, error);
        }
      }
}

function extractTasksProfileId(pathString) {
    // Use a regular expression to find the number after 'tasks\'
    const tasksFolderRegex = /tasks\\(\d+)/i;
    
    // The 'match' method returns an array of the matched groups.
    const match = pathString.match(tasksFolderRegex);
  
    if (match && match.length === 2) {
      // The second group (index 1) is the number we want.
      const tasksId = match[1];
      return tasksId;
    } else {
      return null; // Return null if the pattern is not found.
    }
  }

function extractTaskId(pathString) {
    // Use a regular expression to find the number after 'task-'
    const taskIdRegex = /task-(\d+)/i;
    
    // The 'match' method returns an array of the matched groups.
    const match = pathString.match(taskIdRegex);
  
    if (match && match.length === 2) {
      // The second group (index 1) is the number we want.
      const taskId = match[1];
      return taskId;
    } else {
      return null; // Return null if the pattern is not found.
    }
  }
