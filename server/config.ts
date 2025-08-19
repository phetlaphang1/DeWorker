import * as path from 'path';
// Centralized constants for the application
export const ORIGINAL_CWD = process.cwd();
export const LOCAL_PROFILE = path.join(ORIGINAL_CWD, 'storage', 'local');
export const TASKS_PROFILE = path.join(ORIGINAL_CWD, 'storage', 'tasks');
export let BROWSER_TYPE: "puppeteer" | "playwright" = "puppeteer"; 