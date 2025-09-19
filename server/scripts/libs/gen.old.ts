import puppeteer, { Page, Cookie } from "puppeteer";
import * as useProxy from "@lem0-packages/puppeteer-page-proxy";
import * as https from "https";
import * as http from "http";
import * as fs from "fs";

interface ProfileData {
    customField?: {
        twitter_account?: {
            cookies: Cookie[];
        };
    };
}

export async function setupProxy(page: Page, proxyHost: string): Promise<void> {
    console.log(proxyHost);
    await (useProxy as any)(page, proxyHost);
    await page.goto("https://www.whatismyip.com/");
}

export async function loadCookie(page: Page, filePathOfCookie: string): Promise<Cookie[]> {
    // Load cookies from file
    const storedCookies = fs.readFileSync(filePathOfCookie, 'utf8');
    const cookies: Cookie[] = JSON.parse(storedCookies);
    console.log("Cookies: " + cookies);
    await page.setCookie(...cookies);
    return cookies;
    // Set cookies for the page session
}

export async function loadCookieFromConfig(page: Page, filePathOfCookie: string): Promise<Cookie[] | false> {
    try {
        const configData = fs.readFileSync(filePathOfCookie, "utf8");
        const profileData: ProfileData = JSON.parse(configData);
        const cookies = profileData.customField?.twitter_account?.cookies;
        if (!cookies) return false;
        console.log("Cookies: " + cookies);
        await page.setCookie(...cookies);
        return cookies;
    } catch (error) {
        console.log(error);
        return false;
    }
}

export async function saveCookie(page: Page, filePath: string): Promise<void> {
    // Extract cookies
    const cookies = await page.cookies();

    // Serialize cookies
    const serializedCookies = JSON.stringify(cookies);
    fs.writeFileSync(filePath, serializedCookies);

    console.log(`Cookies saved to: ${filePath}`);
}