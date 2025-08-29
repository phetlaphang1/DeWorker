import puppeteer from "puppeteer";
import useProxy from "@lem0-packages/puppeteer-page-proxy";
import https from "https";
import http from "http";
import fs from "fs";
import path from "path";

export function getRequestFromConfig(config){
    let jsonConfig = config;
    let request;
    try{
        jsonConfig = JSON.parse(config)
    }catch(e){
        // console.log(e);
    }

    request = jsonConfig.task.request;

    try{
        request = JSON.parse(request)
    }catch(e){
        // console.log(e);
    }

    return request;
}

export async function takeScreen(page, filePath) {
    await page.screenshot({
        path: filePath,
        fullPage: true,
    });
}

export async function saveFileFromURL(url, filepath) {
    return new Promise((resolve, reject) => {
        const file = fs.createWriteStream(filepath);
        const request = url.startsWith("https") ? https : http;

        request
            .get(url, (response) => {
                if (response.statusCode !== 200) {
                    reject(new Error(`Failed to download: ${response.statusCode}`));
                    return;
                }

                response.pipe(file);

                file.on("finish", () => {
                    file.close();
                    resolve();
                });

                file.on("error", (err) => {
                    fs.unlink(filepath, () => {}); // Delete the file on error
                    reject(err);
                });
            })
            .on("error", (err) => {
                reject(err);
            });
    });
}

export async function deleteFile(filepath) {
    if (!filepath) return;
    return new Promise((resolve, reject) => {
        fs.unlink(filepath, (err) => {
            if (err) {
                reject(err);
            } else {
                resolve();
            }
        });
    });
}

export async function postToWebhook(url, postData) {
    try {                            
        const response = await fetch(url, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        // Convert the JavaScript object to a JSON string.
        body: JSON.stringify(postData)
        });

        // Check if the request was successful
        if (response.ok) {
            const data = await response.json();
            console.log(`Success: ${postData.comment_task_id}`, data);         
            return data;
        } else {
            console.error('Request failed with status:', response);
            return {
                "success": false
              };
        }
          
    } catch (error) {
      console.error('An error occurred:', error);
    }
}

export async function updateResult(res, filename){
    const jsonFilePath = path.join(process.cwd(),"../", "../",  filename);
    try {
        // Path to the JSON file in the local directory        
        console.log(jsonFilePath);
        
        // Read existing data or create empty structure
        let existingData = { entries: [] };
        try {
            const fileContent = await fs.promises.readFile(jsonFilePath, 'utf8');
            existingData = JSON.parse(fileContent);
            
            // Ensure entries array exists
            if (!existingData.entries) {
                existingData.entries = [];
            }
        } catch (error) {
            // File doesn't exist or is invalid, use default structure
            console.log(`Creating new ${filename} file`);
        }
        
        // Append the new result
        existingData.entries.push({
            timestamp:new Date().toISOString(),
            ...res
        });
        
        // Write back to file
        await fs.promises.writeFile(jsonFilePath, JSON.stringify(existingData, null, 2), 'utf8');
        console.log(`Result appended to ${filename} successfully`);
        
    } catch (error) {
        console.error(`Failed to update ${filename}:`, error);
    }
}
