import puppeteer, { Page as PuppeteerPage } from "puppeteer";
import playwright, { Page as PlaywrightPage } from "playwright";
import * as path from "path";
import { promises as fs } from "fs";
import * as config from "../config";
import { ExecutionConfig, ExecutionResult } from "./executionTypes";
import { runUserScript } from "./userScriptRunner";

export async function launchPuppeteer(
  executionConfig: ExecutionConfig,
  profilePath: string,
){
   // Configure browser launch options for local display
   const launchOptions: any = {   
    headless: process.platform === 'win32'? executionConfig.isHeadless : true,
    executablePath: process.platform === 'win32'? config.PATH_OF_CHROME_WIN32 : puppeteer.executablePath(),
    userDataDir: path.join(profilePath, "chrome-profile"),
    ignoreDefaultArgs: ["--disable-extensions"],    
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox", 
      "--disable-dev-shm-usage",
      "--no-first-run",
      "--ignore-certificate-errors",
      "--ignore-ssl-errors",
      "--ignore-certificate-errors-spki-list",
      "--ignore-certificate-errors-skip-list",
      "--disable-web-security",
      "--allow-running-insecure-content",
      `--window-size=${executionConfig.viewportWidth || 1280},${executionConfig.viewportHeight || 720}`,
    ],
  };
  
  // Configure proxy if enabled
  if (executionConfig.useProxy && executionConfig.proxyHost && executionConfig.proxyPort) {
    // Support both full proxy URLs and separate host/port configurations
    let proxyString: string;
    
    if (executionConfig.proxyHost.includes('://')) {
      // Full proxy URL format (e.g., "socks4://host:port")
      proxyString = executionConfig.proxyHost;
      // Remove duplicate protocol if it exists in the URL already
      if (proxyString.startsWith(`${executionConfig.proxyType}://`) && executionConfig.proxyType) {
        // URL already has correct protocol, use as-is
      } else {
        // Add protocol if missing
        proxyString = `${executionConfig.proxyType}://${executionConfig.proxyHost}`;
      }
    } else {
      // Separate host and port
      proxyString = `${executionConfig.proxyType}://${executionConfig.proxyHost}:${executionConfig.proxyPort}`;
    }
    
    launchOptions.args.push(`--proxy-server=${proxyString}`);
  }
  const browser = await puppeteer.launch(launchOptions);
  return browser;
}

export async function launchPlaywright(
  executionConfig: ExecutionConfig,
  profilePath: string,
){
  // Playwright's launch options are structured a bit differently from Puppeteer's
  let launchOptions = {
  // 1. Headless mode is a direct option, similar to Puppeteer
  headless: executionConfig.isHeadless,
  userDataDir: path.join(profilePath, "chrome-profile"),
  // 2. Executable path is a direct option
  // Playwright automatically detects the correct browser path for the platform
  // but you can still override it if needed.
  executablePath: process.platform === 'win32' ? config.PATH_OF_CHROME_WIN32 : playwright.chromium.executablePath(),

  // 3. Instead of a launch option, userDataDir is used with launchPersistentContext
  // We'll show the launch code below this block
  // userDataDir: path.join(profilePath, "chrome-profile"),

  // 4. Arguments are passed as an array
  args: [
    // These are standard arguments often needed for non-headless/CI environments
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--no-first-run',
    '--disable-web-security',
    '--allow-running-insecure-content',
    // Note: --window-size is not a direct launch arg in Playwright.
    // Instead, the viewport is set on the page or context itself.
  ],

  // 5. Playwright has a dedicated option to ignore certificate errors
  ignoreHTTPSErrors: true,

  };
  let proxyString: string | undefined;

  // Configure proxy if enabled
  if (executionConfig.useProxy && executionConfig.proxyHost && executionConfig.proxyPort) {
  proxyString = `${executionConfig.proxyType}://${executionConfig.proxyHost}:${executionConfig.proxyPort}`;
  }

  const browser = await playwright.chromium.launchPersistentContext(launchOptions.userDataDir, {
    headless: launchOptions.headless,
    executablePath: launchOptions.executablePath,
    ignoreHTTPSErrors: launchOptions.ignoreHTTPSErrors,
    args: launchOptions.args,      
    proxy: proxyString ? { server: proxyString } : undefined,
    // You can also set the viewport here
    viewport: {
      width: executionConfig.viewportWidth,
      height: executionConfig.viewportHeight,
    },
  });
  return browser
}
export async function runScript(
  executionConfig: ExecutionConfig,
  profilePath: string,
  taskPath: string,
  type: string,
  id: number,
): Promise<ExecutionResult> {  
  let result: ExecutionResult;
  const logPrefix = `[${type}-${id}]`;
  console.log(`${logPrefix} Using profile directory: ${profilePath}`);
  const scriptPath = path.join(taskPath, "script.js");    
  const scriptContent = await fs.readFile(scriptPath, "utf8");
  let browser;
  let pages;
  let page;
  if(config.BROWSER_TYPE == 'puppeteer'){
    browser = await launchPuppeteer(executionConfig, profilePath);
    pages = await browser.pages() as PuppeteerPage[];
    page = pages[0]  as PuppeteerPage;    
    await page.setViewport({ width: executionConfig.viewportWidth, height: executionConfig.viewportHeight });    
    if (executionConfig.proxyUsername && executionConfig.proxyPassword) {
      console.log(`[Script] Setting up proxy authentication for ${executionConfig.proxyUsername}`);
      await page.authenticate({
        username: executionConfig.proxyUsername,
        password: executionConfig.proxyPassword
      });
      console.log('[Script] Proxy authentication configured successfully');
    }       
  }else{
    browser = await launchPlaywright(executionConfig, profilePath);
    pages = await browser.pages() as PlaywrightPage[];
    page = pages[0]  as PlaywrightPage; 
    await page.setViewportSize({ width: executionConfig.viewportWidth, height: executionConfig.viewportHeight });
    
    // Playwright uses different proxy authentication method
    // Proxy auth is typically configured during browser launch for Playwright    
    // TBA....
  }

  // Set up logging function
  const writeLogToFile = async (message: string): Promise<void> => {
    const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 19);
    const logEntry = `[${timestamp}] ${message}\n`;
    const logPath = path.join(taskPath, "script.log");
    
    try {
      await fs.appendFile(logPath, logEntry, "utf8");
    } catch (error) {
      console.log(`Failed to write to script.log: ${error}`);
    }
  };

  // Create a profile-specific console function for script execution
  const originalConsoleLog = console.log;
  console.log = function (...args) {
    const message = args
      .map((arg) =>
        typeof arg === "object" ? JSON.stringify(arg, null, 2) : String(arg),
      )
      .join(" ");

    // Filter out Express HTTP request logs and other noise
    const shouldFilter =
      message.includes("[express]") ||
      message.includes("express] GET") ||
      message.includes("express] POST") ||
      message.includes("express] PUT") ||
      message.includes("express] DELETE") ||
      message.includes("304 in") ||
      message.includes("200 in") ||
      message.includes("500 in") ||
      message.includes("404 in") ||
      message.includes("in 1ms") ||
      message.includes("in 2ms") ||
      message.includes("in 3ms") ||
      message.includes("in 4ms") ||
      message.includes("in 5ms") ||
      message.includes("in 6ms") ||
      message.includes("in 7ms") ||
      message.includes("in 8ms") ||
      message.includes("in 9ms") ||
      message.includes("ms ::") ||
      message.includes(':: {"content":') ||
      message.includes("/api/browser-profiles/") ||
      message.includes("/api/tasks/") ||
      /\d+:\d+ [AP]M/.test(message);

    // Only capture relevant script execution logs
    if (!shouldFilter) {
      // Write to log file immediately
      writeLogToFile(`${logPrefix} ${message}`).catch(err => 
        originalConsoleLog(`Failed to write log: ${err}`)
      );
      
      // Send log message to parent process via IPC instead of calling broadcastLog directly
      if (process.send) {
        process.send({ 
          type: 'log',
          logData: { type, id, message, logType: 'info' }
        });
      }
      
      // Use original console.log to avoid recursion
      originalConsoleLog(`${logPrefix} ${message}`);
    }
  };

  // Create output directory
  const outputPath = path.join(taskPath, "output");
  await fs.mkdir(outputPath, { recursive: true });

  // Set up profile-specific paths
  console.log(`Using task directory: ${taskPath}`);
  

  try {
    // Execute the user script using the dedicated script execution module
    result = await runUserScript(
      executionConfig,
      scriptContent,
      taskPath,
      logPrefix,
      browser,
      page,
      writeLogToFile
    );

    // Close the browser after script execution
    try {
      await browser.close();
      console.log(`Browser closed successfully`);
    } catch (closeError) {
      console.log(`Error closing browser: ${closeError}`);
    }

   
    
  } catch (error) {
    console.log(`${executionConfig.name} Script execution error as: ${error}`);
    
    // Close the browser in case of error
    try {
      await browser.close();
      console.log(`${logPrefix} Browser closed after error`);
    } catch (closeError) {
      console.log(`${logPrefix} Error closing browser after script error: ${closeError}`);
    }
    
    
    result =  {
      status: "FAILED" as const,
      message: `Script execution failed: ${(error as Error).message}`,
      duration: 0,
      timestamp: new Date().toISOString(),
      browserType: "puppeteer" as const,
      profileId: executionConfig.profileId,
      profileName: executionConfig.name,
      error: (error as Error).message,
    };
  } finally{
    if (executionConfig.isIncognito) {
      // Remove profile directory
      try {
        await fs.rm(executionConfig.chromeProfilePath, { recursive: true, force: true });  
        console.log(`Profile directory removed successfully`);
      } catch (removeError) {
        console.log(`Error removing profile directory: ${removeError}`);
      }
    }    
  }
  return result;
}

process.on("message", async (params: {
  config: ExecutionConfig;
  profilePath: string;
  taskPath: string;
  type: string;
  id: number;
}) => {
  try {
    // console.log(`PID: ${process.pid} of script received params:`, params);
    const result = await runScript(params.config, params.profilePath, params.taskPath, params.type, params.id);
    if (process.send) {
      process.send({ success: true, result });
    }

  } catch (error) {
    if (process.send) {
      process.send({ 
        success: false, 
        error: error instanceof Error ? error.message : String(error) 
      });
    }
  } finally {
    process.exit(0);
  }
});
