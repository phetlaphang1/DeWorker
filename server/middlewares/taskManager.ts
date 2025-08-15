import { Task, TaskCenterTask } from "../../shared/schema";
import * as fs from "fs";
import * as path from "path";
import { LOCAL_PROFILE, TASKS_PROFILE } from "../services/constants";
import { ExecutionConfig } from "../services/executions/executionTypes";
import { executeScript } from "../services/executions/execution";
import { storage } from "../services/storage";



export async function setupAutoRun() {
  const enabled = process.env.AUTO_RUN_ENABLE === 'true';
  const interval = parseInt(process.env.AUTO_RUN_TIME_INTERVAL || '60') * 1000;

  if (!enabled) return;

  const autoRun = async () => {
    console.log("Auto Run");
    try {      
      const tasks = await getTaskFromTaskCenter();      
      // Process tasks
      for (const task of tasks) {
        if (task.status === 'READY') {
          try {
            console.log("start auto run...");
            await runTaskById(task as Task);
          } catch (error) {
            console.error(`Failed to auto-run task ${task.id}:`, error);
          }
        }
      }
    } catch (error) {
      console.error('Auto-run error:', error);
    }
  };

  autoRun();
  setInterval(autoRun, interval);
}

export async function getTaskFromTaskCenter() {
  if (process.env.TASK_CENTER_URL) {
    try {
      const apiKey = process.env.TASK_CENTER_API_KEY;
      if (!apiKey) {
        return;
      }
      const updateUrl = `${process.env.TASK_CENTER_URL}/api/users/${process.env.TASK_CENTER_USER_ID}/tasks`;
      const response = await fetch(updateUrl, {
        method: 'GET',
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json'
        }
      });
      if (!response.ok) {
        throw new Error(`Failed to fetch task from Task Center: ${response.status}`);
      }
      const tasks = await response.json();
      return tasks;
    } catch (error) {
      console.error(`[Failed to fetch task from Task Center:`, error);
      return null;
    }
  }
}

export async function runTaskById(task: Task) {
    let res: any;        
    try {    
    
      console.log(task.profile );
      console.log(task.script);
      const taskId: string = task.id.toString();
      const profileData = task.profile as TaskCenterTask['profile'] | null;
      const dedicatedProfileId = profileData?.dedicatedProfileId ?? null;      
      
      // Profile management functionality is now handled directly in profiles.ts      
      let profilePath;
      let profileConfig;
      let scriptContent = '';
  
      try {
        // Check if task has dedicated profile
        if (dedicatedProfileId) {
          const profileId = dedicatedProfileId.toString();
          profilePath = path.join(LOCAL_PROFILE, profileId);
          const configPath = path.join(profilePath, 'config.json');
          console.log(`[Task ${taskId}] Using dedicated profile ${profileId} from ${profilePath}`);
          
          try {
            const dedicatedConfigData = await fs.promises.readFile(profilePath, 'utf8');
            profileConfig = JSON.parse(dedicatedConfigData);
            console.log(`[Task ${taskId}] Read config.json from dedicated profile`);
          } catch (configError) {
            console.error(`[Task ${taskId}] Failed to read config from dedicated profile:`, configError);
            // Fallback to default config
            profileConfig = {
              id: taskId.toString(),
              name: `Task ${taskId} Profile`,
              description: `Profile for task ${taskId}`,
              userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              viewportWidth: 1280,
              viewportHeight: 720,
              timezone: 'America/New_York',
              language: 'en-US',
              useProxy: false,
              created: new Date().toISOString(),
              lastModified: new Date().toISOString()
            };
          }
        } else {
          // Use original task profile data logic
          // Create task profile directory
          const profileId = task.profileId?.toString()||"Unknown";        
          profilePath = path.join(TASKS_PROFILE, profileId);
          await fs.promises.mkdir(profilePath, { recursive: true });
          console.log(`[Task ${taskId}] Created temporary profile directory: ${profilePath} (folder: ${profileId})`);
        
          const profileData = task.profile as any || {};
          profileConfig = {
            id: profileId.toString(),
            isHeadless: profileData.isHeadless || false,
            isIncognito: profileData.isIncognito || false,
            name: profileData.name || `Task ${taskId} Profile`,
            description: profileData.description || `Profile for task ${taskId}`,
            userAgent: profileData.userAgent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            customUserAgent: profileData.customUserAgent || '',
            viewportWidth: profileData.viewportWidth || 1280,
            viewportHeight: profileData.viewportHeight || 720,
            timezone: profileData.timezone || 'America/New_York',
            language: profileData.language || 'en-US',
            useProxy: profileData.useProxy || false,
            proxyType: profileData.proxyType || 'http',
            proxyHost: profileData.proxyHost || '',
            proxyPort: profileData.proxyPort || '',
            proxyUsername: profileData.proxyUsername || '',
            proxyPassword: profileData.proxyPassword || '',
            customField: profileData.customField || null,
            created: new Date().toISOString(),
            lastModified: new Date().toISOString()
          };
  
          const configPath = path.join(profilePath, 'config.json');
          await fs.promises.writeFile(configPath, JSON.stringify(profileConfig, null, 2), 'utf8');
          console.log(`[Task ${taskId}] Created config.json from task profile data`);
        }
       
        // Create chrome-profile directory for browser session data
        const chromeProfilePath = path.join(profilePath, 'chrome-profile');
        await fs.promises.mkdir(chromeProfilePath, { recursive: true });
        const taskPath = path.join(profilePath, "task-" + taskId.toString());
        await fs.promises.mkdir(taskPath, { recursive: true });
  
        // Write script file
        const script = task.script as { content?: string } || {};
        scriptContent = script.content || '';
        const scriptPath = path.join(taskPath, 'script.js');
        await fs.promises.writeFile(scriptPath, scriptContent, 'utf8');
        console.log(`[Task ${taskId}] Created script.js`);
  
        // Write script file
        const request = task.request;
        const requestPath = path.join(taskPath, 'request.json');
        await fs.promises.writeFile(requestPath,  JSON.stringify(request, null, 2), 'utf8');
        console.log(`[Task ${taskId}] Created request.json`);
  
        // Prepare execution config
        const executionConfig: ExecutionConfig = {
          id: task.id.toString(),
          profileId: profileConfig.id,
          name: profileConfig.name,
          isHeadless: profileConfig.isHeadless || false,
          isIncognito: profileConfig.isIncognito || false,
          userAgent: profileConfig.userAgent || 'chrome-linux',
          viewportWidth: profileConfig.viewportWidth || 1280,
          viewportHeight: profileConfig.viewportHeight || 720,
          timezone: profileConfig.timezone || 'America/New_York',
          language: profileConfig.language || 'en-US',
          useProxy: profileConfig.useProxy || false,
          proxyType: profileConfig.proxyType || 'http',
          proxyHost: profileConfig.proxyHost || '',
          proxyPort: profileConfig.proxyPort || '',
          proxyUsername: profileConfig.proxyUsername || '',
          proxyPassword: profileConfig.proxyPassword || '',          
          chromeProfilePath: path.join(profilePath, "chrome-profile"),
          scriptPath: path.join(taskPath, "script.js"),
          requestPath: path.join(taskPath, "request.json")

        };
  

        // Update status as "RUNNING" in Task Center
        await updateTaskCenter(task.id.toString(), 'RUNNING', null);
        
        const result = await executeScript(executionConfig, profilePath, taskPath, "task", task.id);
                
        // Update task status in local storage
        await storage.updateTask(task.id, {
          status: result.status,
          response: result
        });
    
        // Update task in Task Center if URL is configured
        await updateTaskCenter(task.id.toString(), result.status , result);
       
      } catch (error) {
        console.error(`[Task ${taskId}] Error during execution:`, error);
        throw error;
      }
    } catch (error) {
      console.error(`[Task ${task.id}] Error during task execution:`, error);
      throw error;
    }
  
    return res;
  }

async function updateTaskCenter(taskId: string, status: string, response: any) {
  console.log("Updating task to center.....")
  if (process.env.TASK_CENTER_URL) {
    try {
      const apiKey = process.env.TASK_CENTER_API_KEY;
      if (!apiKey) {
        return;
      }
      const updateUrl = `${process.env.TASK_CENTER_URL}/api/tasks/${taskId}`;
      const resultUpdate = await fetch(updateUrl, {
        method: 'PUT',
        headers: {
          'api-key': apiKey,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          status: status,
          response: response
        })
      });
      console.log("resultUpdate",resultUpdate);
      if (!resultUpdate.ok) {
        throw new Error(`Failed to update task in Task Center: ${resultUpdate.status}`);
      }
    } catch (error) {
      console.error(`[Task ${taskId}] Failed to update Task Center:`, error);
    }
  }
}