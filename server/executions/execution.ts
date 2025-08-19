import { promises as fs } from "fs";
import path from "path";
import { ExecutionConfig, ExecutionResult } from "./executionTypes";
import { ORIGINAL_CWD } from "../middlewares/scriptManager";
import { Profile } from "@shared/schema";
import { exec, fork } from "child_process";
import { promisify } from "util";
import { fileURLToPath } from "url";
import { storage } from '../services/storage';
import { Task } from '@shared/schema';
import { broadcastLog } from "../services/websocket";

export async function killChromeProcessesUsingProfile(
  profilePath: string,
): Promise<void> {
  try {
    const execAsync = promisify(exec);

    // Windows-specific command to find and kill Chrome processes
    const command = process.platform === 'win32' 
      ? `wmic process where "commandline like '%${profilePath.replace(/\\/g, '\\\\')}%'" get processid`
      : `ps aux | grep -E "(chrome|chromium-browser|google-chrome)" | grep "${profilePath}" | awk '{print $2}'`;

    const { stdout } = await execAsync(command);
    
    let pids: string[] = [];
    if (process.platform === 'win32') {
      // Parse WMIC output
      pids = stdout
        .split('\n')
        .slice(1) // Skip header
        .map(line => line.trim())
        .filter(Boolean);
    } else {
      pids = stdout.trim().split("\n").filter(Boolean);
    }

    if (pids.length === 0) {
      console.log(`No Chrome processes found for profile: ${profilePath}`);
      return;
    }

    // Kill each process
    for (const pid of pids) {
      if (pid && pid !== "") {
        try {
          await execAsync(process.platform === 'win32' 
            ? `taskkill /F /PID ${pid}`
            : `kill -9 ${pid}`);
          console.log(`Killed Chrome process with PID: ${pid}`);
        } catch (error) {
          console.error(`Failed to kill process ${pid}:`, error);
        }
      }
    }
  } catch (error) {
    console.error('Error killing Chrome processes:', error);
    throw error;
  }
}

export async function killAllChromeProcesses(): Promise<{ killed: number; message?: string }> {
  try {
    // Windows command to find and kill Chrome processes
    const command = process.platform === 'win32' 
      ? 'taskkill /F /IM chrome.exe /IM chromedriver.exe /IM chromium.exe'
      : 'pkill -f "(chrome|chromium-browser|google-chrome)"';
    
    const { stdout, stderr } = await promisify(exec)(command);
    
    if (stderr) {
      console.error('Error killing Chrome processes:', stderr);
      return { killed: 0, message: stderr };
    }
    
    console.log('Chrome processes killed:', stdout);
    return { killed: stdout.includes('terminated') ? 1 : 0 };
  } catch (error: any) {
    console.error('Error killing Chrome processes:', error);
    return { killed: 0, message: error.message };
  }
}

export async function readProfileConfig(
  profileFolder: string,
  profile: Profile,
): Promise<any> {
  // Start with default profile config
  let profileConfig: any = { ...profile };

  // Try to read from config.json file
  const configPath = path.join(ORIGINAL_CWD, profileFolder, "config.json");
  try {
    const configContent = await fs.readFile(configPath, "utf8");
    profileConfig = { ...profileConfig, ...JSON.parse(configContent) };
  } catch (configError: any) {
    console.warn(`Failed to read config.json: ${configError.message}`);
  }

  return profileConfig;
}

export async function validateScript(scriptPath: string): Promise<void> {
  try {
    await fs.access(scriptPath);
  } catch (error: any) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT') {
      throw new Error("Script file not found");
    } else {
      throw error;
    }
  }
}

export async function executeScript(
  config: ExecutionConfig,
  profilePath: string,
  taskPath: string,
  type: string,
  id: number,
): Promise<ExecutionResult> {
  try {
    console.log(`Killing Chrome processes using profile: ${profilePath}\\chrome-profile`);
    await killChromeProcessesUsingProfile(path.join(profilePath, "chrome-profile"));

    try {
      // Ensure profilePath is absolute and normalized
      const absoluteProfilePath = path.isAbsolute(profilePath) 
        ? profilePath 
        : path.join(ORIGINAL_CWD, profilePath);
      
      // Fork executionScript.ts as a child process
      // const script = fork(path.join(path.dirname(fileURLToPath(import.meta.url)), "scriptRunner"));
      const script = fork(path.join(ORIGINAL_CWD, "server", "executions", "scriptRunner"));
      
      // Send execution parameters to child process
      script.send({
        config,
        profilePath: absoluteProfilePath,
        taskPath,
        type,
        id
      });

      // Wait for response from child process
      const result = await new Promise<ExecutionResult>((resolve, reject) => {
        script.on("message", (message: any) => {
          // Handle log messages from child process
          if (message.type === 'log') {
            const { type, id, message: logMessage, logType } = message.logData;
            broadcastLog(type, id, logMessage, logType);
            return;
          }
          
          // Handle result messages
          if (message.success) {
            resolve(message.result!);
          } else {
            reject(new Error(message.error));
          }
        });

        script.on("error", (error: any) => {
          reject(error);
        });

        script.on("exit", (code: number) => {
          if (code !== 0) {
            reject(new Error(`Child process exited with code ${code}`));
          }
        });
      });

      return result;
    } catch (error: any) {
      console.log(`${config.name} Script execution error with: ${error}`);
      
      // Close the browser in case of error
      try {      
        console.log(`${type}-${id} Browser closed after error`);
      } catch (closeError: any) {
        console.log(`${type}-${id} Error closing browser after script error: ${closeError}`);
      }
      
      return {
        status: "FAILED" as const,
        message: `Script execution failed: ${(error as Error).message}`,
        duration: 0,
        timestamp: new Date().toISOString(),
        browserType: "puppeteer" as const,
        profileId: config.profileId,
        profileName: config.name,
        error: (error as Error).message,        
      };
    }
  } finally {
  }
}