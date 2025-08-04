import axios from "axios";
import dotenv from "dotenv";    
dotenv.config();


async function promptBase() {   
    const apiUrl = process.env.RAI_API_URL;
    const apiKey = process.env.RAI_API_KEY;

    const data = {
        model: "text-model",
        messages: [
            { role: "system", content: "You are a helpful assistant." },
            { role: "user", content: "Make a comment for this post." },
        ],
    };

    await axios
        .post(apiUrl, data, {
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`,
            },
        })
        .then((response) => {
            // console.log(response);
            console.log("Response:", response.data.choices[0].message.content);
            return response.data.choices[0].message.content;
        })
        .catch((error) => {
            console.error("Error:", error.response ? error.response.data : error.message);
        });
}

async function promptByContent(content) {    
    const apiUrl = process.env.RAI_API_URL;
    const apiKey = process.env.RAI_API_KEY;

    const data = {
        model: "text-model",
        messages: [
            {
                role: "system",
                // content: "You get a tweet and return a comment. Remmember a comment only",
                content: "You get a tweet and return a comment",
            },
            { role: "user", content: content },
        ],
    };

    const comment = await axios
        .post(apiUrl, data, {
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${apiKey}`,
            },
        })
        .then((response) => {
            // console.log("Response:", response);
            // console.log("Response:", response.data.choices);
            // console.log("Response:", response.data.choices[0].message);
            // console.log("Response:", response.data.choices[0].message.content);
            return response.data.choices[0].message.content;
        })
        .catch((error) => {
            console.error("Error:", error.response ? error.response.data : error.message);
        });
    return comment;
}

async function getCommentByAI(post) {
    let content = "Check this post as below then return a comment without any explaination: \n";
    content += post;
    console.log("User prompt: " + content);
    console.log("Waiting Roxane AI repsonse...");
    const rawComment = await promptByContent(content);
    let comment = "👍";
    if (rawComment) {
        console.log(rawComment);
        const tag = "</think>";
        const index = rawComment.indexOf(tag);

        if (index == -1) {
            comment = rawComment;
        } else {
            comment = rawComment.slice(index + tag.length, rawComment.length);
            const reasoning = rawComment.slice(0, index);
            console.log("Reasoning: ");
            console.log(reasoning);
            console.log("Comment: ");
            console.log(comment);
        }
    }

    return comment;
}

export { promptBase, promptByContent, getCommentByAI };
