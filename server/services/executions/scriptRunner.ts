import puppeteer from "puppeteer";
import playwright from "playwright";
import { promises as fs } from "fs";
import * as path from "path";
import { loadES6Module } from "./scriptModule";
import { ExecutionConfig, ExecutionResult } from "./executionTypes";
import { createRequire } from "module";
import { getBrowserType } from "server/routes/settings";
export let runningTasks = 0;
export let runningProfiles = 0;

// Create require function for ES module context
const nodeRequire = createRequire(import.meta.url);

export async function runScript(
  config: ExecutionConfig,
  profilePath: string,
  taskPath: string,
  type: string,
  id: number,
): Promise<ExecutionResult> {  
  if(taskPath.includes("local")){
    runningProfiles++;
  }else{
    runningTasks++;
  }

  const logPrefix = `[${type}-${id}]`;
  console.log(`${logPrefix} Using profile directory: ${profilePath}`);
  // Load the script content
  const scriptPath = path.join(taskPath, "script.js");    
  const scriptContent = await fs.readFile(scriptPath, "utf8");
  console.log(`${logPrefix} Executing automation script...`);
  // console.log(`${logPrefix} Script content: ${scriptContent}`);

  // Launch browser with proper configuration  
  console.log(`${logPrefix} Using proxy: ${config.useProxy ? `${config.proxyType}://${config.proxyHost}:${config.proxyPort}` : 'none'}`);
  console.log(`${logPrefix} Using timezone: ${config.timezone}`);
  console.log(`${logPrefix} Using language: ${config.language}`);
  console.log(`${logPrefix} Using user agent: ${config.userAgent}`);
  console.log(`${logPrefix} Using viewport: ${config.viewportWidth}x${config.viewportHeight}`);
  console.log(`${logPrefix} On platform: ${process.platform}`);

  let browser;
  let pages;
  if(getBrowserType() == 'puppeteer'){
    // Configure browser launch options for local display
    const launchOptions: any = {   
      headless: process.platform === 'win32'? config.isHeadless : true,
      executablePath: process.platform === 'win32'? process.env.PATH_OF_CHROME_WIN32 : puppeteer.executablePath(),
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
        `--window-size=${config.viewportWidth || 1280},${config.viewportHeight || 720}`,
      ],
    };
    
    // Configure proxy if enabled
    if (config.useProxy && config.proxyHost && config.proxyPort) {
      // Support both full proxy URLs and separate host/port configurations
      let proxyString: string;
      
      if (config.proxyHost.includes('://')) {
        // Full proxy URL format (e.g., "socks4://host:port")
        proxyString = config.proxyHost;
        // Remove duplicate protocol if it exists in the URL already
        if (proxyString.startsWith(`${config.proxyType}://`) && config.proxyType) {
          // URL already has correct protocol, use as-is
        } else {
          // Add protocol if missing
          proxyString = `${config.proxyType}://${config.proxyHost}`;
        }
      } else {
        // Separate host and port
        proxyString = `${config.proxyType}://${config.proxyHost}:${config.proxyPort}`;
      }
      
      launchOptions.args.push(`--proxy-server=${proxyString}`);
    }
    browser = await puppeteer.launch(launchOptions);
    console.log(`${logPrefix} Puppeteer browser launched successfully`);     
    pages = await browser.pages();
  }else{
    // Playwright's launch options are structured a bit differently from Puppeteer's
    let launchOptions = {
      // 1. Headless mode is a direct option, similar to Puppeteer
      headless: config.isHeadless,
      userDataDir: path.join(profilePath, "chrome-profile"),
      // 2. Executable path is a direct option
      // Playwright automatically detects the correct browser path for the platform
      // but you can still override it if needed.
      executablePath: process.platform === 'win32' ? process.env.PATH_OF_CHROME_WIN32 : playwright.chromium.executablePath(),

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
    if (config.useProxy && config.proxyHost && config.proxyPort) {
      proxyString = `${config.proxyType}://${config.proxyHost}:${config.proxyPort}`;
    }

    browser = await playwright.chromium.launchPersistentContext(launchOptions.userDataDir, {
      headless: launchOptions.headless,
      executablePath: launchOptions.executablePath,
      ignoreHTTPSErrors: launchOptions.ignoreHTTPSErrors,
      args: launchOptions.args,      
      proxy: proxyString ? { server: proxyString } : undefined,
      // You can also set the viewport here
      viewport: {
        width: config.viewportWidth,
        height: config.viewportHeight,
      },
    });
    console.log(`${logPrefix} Playwright browser launched successfully`);     
    pages = browser.pages();
  }


  const page = pages[0] as any; // Get the first page
  if (config.proxyUsername && config.proxyPassword) {
    await page.authenticate({
      username: config.proxyUsername,
      password: config.proxyPassword
    });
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
  
  let result;
  try {
    // Execute the user script using the dedicated script execution module
    result = await runUserScript(
      config,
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
    console.log(`${config.name} Script execution error as: ${error}`);
    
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
      profileId: config.profileId,
      profileName: config.name,
      error: (error as Error).message,
    };
  } finally{
    if (config.isIncognito) {
      // Remove profile directory
      try {
        await fs.rm(config.chromeProfilePath, { recursive: true, force: true });  
        console.log(`Profile directory removed successfully`);
      } catch (removeError) {
        console.log(`Error removing profile directory: ${removeError}`);
      }
    }    
  }
  return result;
}

async function runUserScript(
  config: ExecutionConfig,
  scriptContent: string,
  taskPath: string,
  logPrefix: string,
  browser: any,
  page: any,
  writeLogToFile: (message: string) => Promise<void>
): Promise<ExecutionResult> {
  // Execute the user script in async context
  try {
    // Preprocess script to handle ES6 imports by converting them to require statements
    let processedScript = scriptContent;
    console.log(`Original script (first 200 chars):`);
    console.log(scriptContent.substring(0, 200));

    // Convert ES6 import statements to require statements with mock modules
    const originalLength = processedScript.length;
    processedScript = processedScript.replace(
      /import\s+\*\s+as\s+(\w+)\s+from\s+["']([^"']+)["'];?/g,
      'const $1 = require("$2");',
    );

    // Log if any changes were made
    if (processedScript.length !== originalLength) {
      console.log(`Script imports converted to require statements`);
    } else {
      console.log(`No script changes made`);
    }

    const requireES6Module = await loadES6Module(writeLogToFile);

    // Create custom require function that loads pre-loaded modules
    const requireForScript = (moduleName: string) => {
      console.log(`Script requesting module: ${moduleName}`);

      if (moduleName === "#gen") {
        console.log("Returning pre-loaded #gen module, keys: " + JSON.stringify(Object.keys(requireES6Module.genModule)));
        return requireES6Module.genModule;
      } else if (moduleName === "#act") {
        console.log("Returning pre-loaded #act module, keys: " + JSON.stringify(Object.keys(requireES6Module.actModule)));
        return requireES6Module.actModule;
      } else if (moduleName === "#actTwitter") {
        console.log("Returning pre-loaded #actTwitter module, keys: " + JSON.stringify(Object.keys(requireES6Module.actTwitterModule)));
        return requireES6Module.actTwitterModule;
      } else if (moduleName === "#rai") {
        console.log("Returning pre-loaded #rai module, keys: " + JSON.stringify(Object.keys(requireES6Module.raiModule)));
        return requireES6Module.raiModule;
      } else {
        // For other modules, use the Node.js require function
        try {
          return nodeRequire(moduleName);
        } catch (error) {
          console.log(`Failed to require module ${moduleName}: ${(error as Error).message}`);
          return {};
        }
      }
    };

    // Use eval to execute the script with proper async context and Node.js modules
    const AsyncFunction = Object.getPrototypeOf(
      async function () {},
    ).constructor;
    console.log("Processed Script:....");
    console.log(processedScript);
    const scriptFunction = new AsyncFunction(
      "browser",
      "page",
      "pause",
      "fs",
      "path",
      "require",
      "console",
      "log",
      processedScript,
    );

    // Import the required modules using nodeRequire
    const nodeFs = nodeRequire('fs');
    const nodePath = nodeRequire('path');
    
    // Create fs module with both sync and async methods for script access
    const fsForScript = {
      mkdir: fs.mkdir,
      writeFile: fs.writeFile,
      readFile: fs.readFile,
      access: fs.access,
      readFileSync: nodeFs.readFileSync,
      writeFileSync: nodeFs.writeFileSync,
      existsSync: nodeFs.existsSync,
      mkdirSync: nodeFs.mkdirSync,
      promises: {
        mkdir: fs.mkdir,
        writeFile: fs.writeFile,
        readFile: fs.readFile,
        access: fs.access,
      },
    };

    // Create path module with profile-specific utilities
    const pathForScript = {
      ...path,
      join: (...segments: any[]) => path.join(taskPath, ...segments),
      outputJoin: (...segments: any[]) =>
        path.join(taskPath + "/output/", ...segments),
      resolve: (...segments: any[]) => path.resolve(taskPath, ...segments),
    };

    // Create pause function for scripts
    const pauseForScript = async (time: number) => {
      console.log("Pause in " + time + " milliseconds...");
      return new Promise((resolve) => setTimeout(resolve, time));
    };

    await writeLogToFile('Executing automation script');
    const startTime = Date.now();
    
    // Store original working directory
    // const originalCwd = process.cwd();
    
    try {
      // Change working directory to profile path for relative path resolution
      process.chdir(taskPath);
      
      await scriptFunction(
        browser,
        page, 
        pauseForScript,
        fsForScript,
        pathForScript,
        requireForScript,
        console,
        { log: (message: string) => writeLogToFile(`[Script Log] ${message}`) }
      );
    } finally {
      // Restore original working directory
      // process.chdir(originalCwd);
    }
    
    const duration = Date.now() - startTime;
    await writeLogToFile('Script execution completed successfully');
    
    // Return success result
    return {
      status: "COMPLETED" as const,
      message: "Script execution completed successfully",
      duration,
      timestamp: new Date().toISOString(),
      browserType: "puppeteer",
      profileId: config.id,
      profileName: config.name,
    };
  } catch (scriptError) {
    const errorMessage =
      scriptError instanceof Error
        ? scriptError.message
        : String(scriptError);
    const errorStack = scriptError instanceof Error ? scriptError.stack : "";
    await writeLogToFile(`Script execution error: ${errorMessage}`);
    if (errorStack) {
      await  writeLogToFile(`Error stack: ${errorStack}`);
    }

    // Capture error screenshot to output folder
    try {
      if (browser && browser.pages && page) {       
        if (page && !page.isClosed()) {
          const errorScreenshotPath = path.join(
            taskPath,
            "output",
            "error.png",
          );
          // Ensure output directory exists
          await fs.mkdir(path.dirname(errorScreenshotPath), {
            recursive: true,
          });

          await page.screenshot({
            path: errorScreenshotPath,
            fullPage: false,
          });
          console.log(
            `${logPrefix} Error screenshot saved to ${errorScreenshotPath}`,
          );
        }
      }
    } catch (screenshotError: any) {
      console.log(
        `${logPrefix} Failed to capture error screenshot: ${screenshotError.message}`,
      );
    }

    // Return error result instead of throwing
    return {
      status: "FAILED" as const,
      message: `Script execution failed: ${errorMessage}`,
      duration: Date.now() - (Date.now()), // Will be 0 for errors
      timestamp: new Date().toISOString(),
      browserType: "puppeteer",
      profileId: config.id,
      profileName: config.name,
      error: errorMessage,
    };
  } 
}

process.on("message", async (params: {
  config: ExecutionConfig;
  profilePath: string;
  taskPath: string;
  type: string;
  id: number;
}) => {
  try {
    console.log(`PID: ${process.pid} of script received params:`, params);
    const result = await runScript(params.config, params.profilePath, params.taskPath, params.type, params.id);
    if (process.send) {
      process.send({ success: true, result });
    }

    if(params.taskPath.includes("local")){
      runningProfiles--;
    }else{
      runningTasks--;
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
