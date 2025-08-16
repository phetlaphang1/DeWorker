import puppeteer from "puppeteer";
import speakeasy from "speakeasy";

async function pause(time) {
    console.log("Pause   in " + time + " milliseconds...");
    return new Promise(function (resolve) {
        setTimeout(resolve, time);
    });
}

async function click(page, xpath, index = null) {
    console.log("Click: " + xpath);
    try {
        const element = await getElement(page, xpath, index);
        await element.click();
        return true;
    } catch (error) {
        console.log("Not present: " + xpath);
        return false;
    }
}

async function type(page, xpath, text) {
    console.log("Type: " + text + " in " + xpath);
    const element = await page.waitForSelector("::-p-xpath(" + xpath + ")");
    await element.type(text);
}

async function scrollToEndOfPage(page) {
    const prevHeight = await page.evaluate("document.documentElement.scrollHeight");
    await page.evaluate("window.scrollTo(0, document.documentElement.scrollHeight)");
    await page
        .waitForFunction(`document.documentElement.scrollHeight > ${prevHeight}`, {
            timeout: 10000,
        })
        .catch(() => console.log("No new content loaded or scroll timeout."));
    await pause(2000);
    const postHeight = await page.evaluate("document.documentElement.scrollHeight");
    console.log("Scroll down with height from: " + prevHeight + " to: " + postHeight);
    return { prevHeight, postHeight };
}

async function scrollToHomeOfPage(page) {
    const prevHeight = await page.evaluate("document.documentElement.scrollHeight");
    await page.evaluate("window.scrollTo(0, 0)");
    await pause(2000);
    const postHeight = await page.evaluate("document.documentElement.scrollHeight");
    console.log("Scroll up with height from: " + prevHeight + " to: " + postHeight);
    return { prevHeight, postHeight };
}

async function checkElement(page, xpath) {
    try {
        await page.waitForSelector("::-p-xpath(" + xpath + ")", {
            timeout: 1000,
        });
        return true;
    } catch (error) {
        return false;
    }
}

async function waitForTrueElement(page, time, xpathTrue, xpathFalse) {
    let presented = false;

    for (let index = 0; index < time; index++) {
        if (await checkElement(page, xpathTrue)) {
            presented = true;
            break;
        }
        if (await checkElement(page, xpathFalse)) {
            presented = false;
            break;
        }
    }
    if (presented) {
        console.log("Present: " + xpathTrue);
    } else {
        console.log("Not Present: " + xpathTrue);
    }

    return presented;
}

async function getAttribute(page, xpath, attributeName, index = null) {
    try {
        const element = await getElement(page, xpath, index);
        const propertyHandle = await element.getProperty(attributeName);
        const propertyValue = await propertyHandle.jsonValue();
        return propertyValue;
    } catch (error) {
        // Handle cases where selector might not be found within timeout
        if (error.name === "TimeoutError") {
            console.warn(`Timeout waiting for element with selector "${xpath}".`);
            return null;
        }
        console.error(`Error getting attribute "${attributeName}" for "${xpath}":`, error);
        return null;
    }
}

async function getElement(page, xpath, index = null) {
    const elements = await page.$$("xpath/" + xpath);
    if (index) {
        if (elements[index]) {
            return elements[index];
        } else {
            console.log("There are no element of " + xpath);
        }
    } else {
        return elements[0];
    }
}

export {
    pause,
    click,
    type,
    scrollToEndOfPage,
    scrollToHomeOfPage,
    checkElement,
    waitForTrueElement,
    getAttribute,
    getElement,
};
