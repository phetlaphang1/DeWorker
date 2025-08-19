import * as path from 'path';

// For Execution
export let AUTO_RUN_ENABLE = true;
export let AUTO_RUN_TIME_INTERVAL = 15;
export let MAXIMUM_RUNNING_TASKS = 1;

// For Script Runner
export const ORIGINAL_CWD = process.cwd();
export const LOCAL_PROFILE = path.join(ORIGINAL_CWD, 'storage', 'local');
export const TASKS_PROFILE = path.join(ORIGINAL_CWD, 'storage', 'tasks');
export const PATH_OF_CHROME_WIN32="C:\Program Files\Google\Chrome\Application\chrome.exe";
export const PATH_OF_CHROME_OTHER="/usr/bin/chromium-browser";
export let BROWSER_TYPE: "puppeteer" | "playwright" = "puppeteer"; 
