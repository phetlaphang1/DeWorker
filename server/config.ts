import * as path from 'path';

// For Task Execution
export let IS_AUTO_RUN_TASK = false;
export let INTERVAL_OF_AUTO_RUN_TASK = 15;
export let PARRALEL_RUNNING_TASK = 1;
// export let START_RETRY_ID = 380;

// For Profile Execution
export let IS_AUTO_RUN_PROFILE = false;
export let INTERVAL_OF_AUTO_RUN_PROFILE = 15;
export let PARRALEL_RUNNING_PROFILE = 1;
export let IS_TWITTER_CARRING = false;

// For Script Runner
export const ORIGINAL_CWD = process.cwd();
export const LOCAL_PROFILE = path.join(ORIGINAL_CWD, 'storage', 'local');
export const TASKS_PROFILE = path.join(ORIGINAL_CWD, 'storage', 'tasks');
export const PATH_OF_CHROME_WIN32="C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
export const PATH_OF_CHROME_OTHER="/usr/bin/chromium-browser";
export let BROWSER_TYPE: "puppeteer" | "playwright" = "puppeteer";

export function innitializeConfig(){
  
  IS_AUTO_RUN_TASK = process.env.IS_AUTO_RUN_TASK?Boolean(process.env.IS_AUTO_RUN_TASK):false;
  INTERVAL_OF_AUTO_RUN_TASK = process.env.INTERVAL_OF_AUTO_RUN_TASK?Number(process.env.INTERVAL_OF_AUTO_RUN_TASK):15;
  PARRALEL_RUNNING_TASK = process.env.PARRALEL_RUNNING_TASK?Number(process.env.PARRALEL_RUNNING_TASK):1;

  IS_AUTO_RUN_PROFILE = process.env.IS_AUTO_RUN_PROFILE?Boolean(process.env.IS_AUTO_RUN_PROFILE):false;
  INTERVAL_OF_AUTO_RUN_PROFILE = process.env.INTERVAL_OF_AUTO_RUN_PROFILE?Number(process.env.INTERVAL_OF_AUTO_RUN_PROFILE):15;
  PARRALEL_RUNNING_PROFILE = process.env.PARRALEL_RUNNING_PROFILE?Number(process.env.PARRALEL_RUNNING_PROFILE):1;

  IS_TWITTER_CARRING = process.env.IS_AUTO_TWITTER_PROFILE?Boolean(process.env.IS_AUTO_TWITTER_PROFILE):false;

}

// Setter functions for updating configuration values
export function updateTaskSettings(settings: {
  isAutoRunTask?: boolean;
  intervalOfAutoRunTask?: number;
  parallelRunningTask?: number;
}) {
  if (typeof settings.isAutoRunTask === 'boolean') {
    IS_AUTO_RUN_TASK = settings.isAutoRunTask;
  }
  if (typeof settings.intervalOfAutoRunTask === 'number' && settings.intervalOfAutoRunTask > 0) {
    INTERVAL_OF_AUTO_RUN_TASK = settings.intervalOfAutoRunTask;
  }
  if (typeof settings.parallelRunningTask === 'number' && settings.parallelRunningTask > 0) {
    PARRALEL_RUNNING_TASK = settings.parallelRunningTask;
  }
}

export function updateProfileSettings(settings: {
  isAutoRunProfile?: boolean;
  intervalOfAutoRunProfile?: number;
  parallelRunningProfile?: number;
  isTwitterCarring?: boolean;
}) {
  if (typeof settings.isAutoRunProfile === 'boolean') {
    IS_AUTO_RUN_PROFILE = settings.isAutoRunProfile;
  }
  if (typeof settings.intervalOfAutoRunProfile === 'number' && settings.intervalOfAutoRunProfile > 0) {
    INTERVAL_OF_AUTO_RUN_PROFILE = settings.intervalOfAutoRunProfile;
  }
  if (typeof settings.parallelRunningProfile === 'number' && settings.parallelRunningProfile > 0) {
    PARRALEL_RUNNING_PROFILE = settings.parallelRunningProfile;
  }
  if (typeof settings.isTwitterCarring === 'boolean') {
    IS_TWITTER_CARRING = settings.isTwitterCarring;
  }
} 
