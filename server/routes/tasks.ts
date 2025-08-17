import type { Express } from "express";
import * as fs from "fs";
import * as path from "path";
import { storage } from "../services/storage";

import {
  insertTaskSchema,
  type TaskCenterTask,
  type InsertTask,
  type Task,
  type Profile
} from "../../shared/schema";
import { 
  killChromeProcessesUsingProfile,
} from "../executions/execution";


import { getLog, getOutput, getOutputFile } from "../middlewares/logAndOuput";
import { TASKS_PROFILE } from "../middlewares/scriptManager";
import { runTaskById, getTaskFromTaskCenter, updateTaskCenter } from "../middlewares/taskManager";
import { getTaskPathFromTaskId } from "server/middlewares/utils";

export function registerTaskRoutes(app: Express) {
  // Task routes
  app.get("/api/tasks", async (req, res) => {
    try {
      const tasks = await storage.getTasks();
      res.json(tasks);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch tasks" });
    }
  });

  app.get("/api/tasks/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const task = await storage.getTask(id);
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }
      res.json(task);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch task" });
    }
  });

  // Task execution route - creates temporary profile and runs script
  app.post("/api/tasks/:id/run", async (req, res) => {
    try {
    const taskId = parseInt(req.params.id);      
    const { headless = false } = req.body; // Extract headless parameter from request body
    const task = await storage.getTask(taskId);    
    if (!task) {
      return res.status(404).json({ message: "Task not found" });
    }

    // Check if task has dedicated profile or profile/script data
    const profileData = task.profile as TaskCenterTask['profile'] | null;
    const dedicatedProfileId = profileData?.dedicatedProfileId ?? null;
    if (!dedicatedProfileId && (!task.profile || !task.script)) {
      return res.status(400).json({ 
        message: "Task missing dedicated profile or profile/script data",
        details: {
          hasDedicatedProfile: !!dedicatedProfileId,
          hasProfile: !!task.profile,
          hasScript: !!task.script
        }
      });
    }
    const result = await runTaskById(task);
    res.json({
      message: `Task [${task.id}] Executed Completely`,
      status: "success",
      execution: result,
    });
    } catch (error) {
      console.error("Task execution error:", error);
      return res.status(500).json({
        status: 'error',
        message: error instanceof Error ? error.message : 'Task execution failed',
        execution: {
          status: 'error'
        }
      });
    }
  });  

  app.put("/api/tasks/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const updates = req.body;
      const task = await storage.updateTask(id, updates);
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }
      res.json(task);
    } catch (error) {
      res.status(500).json({ message: "Failed to update task" });
    }
  });

  app.delete("/api/tasks/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const deleted = await storage.deleteTask(id);
      if (!deleted) {
        return res.status(404).json({ message: "Task not found" });
      }
      res.json({ message: "Task deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete task" });
    }
  });

  // Fetch tasks from Task Center API
  app.post("/api/tasks/fetch-from-task-center", async (req, res) => {
    try {
      // // console.log("Environment check:", {
      // //   hasUrl: !!process.env.TASK_CENTER_URL,
      // //   hasKey: !!process.env.TASK_CENTER_API_KEY,
      // //   url: process.env.TASK_CENTER_URL,
      // //   nodeEnv: process.env.NODE_ENV
      // // });

      // const taskCenterUrl = process.env.TASK_CENTER_URL;
      // const taskCetnerUserId = process.env.TASK_CENTER_USER_ID;
      // const taskCenterApiKey = process.env.TASK_CENTER_API_KEY;
      

      // if (!taskCenterUrl || !taskCenterApiKey) {
      //   return res.status(400).json({ 
      //     message: "Task Center configuration missing",
      //     details: {
      //       hasUrl: !!taskCenterUrl,
      //       hasKey: !!taskCenterApiKey
      //     }
      //   });
      // }
  
      // const response = await fetch(`${taskCenterUrl}/api/users/${taskCetnerUserId}/tasks`, {
      //   method: "GET",
      //   headers: {
      //     "api-key": taskCenterApiKey,
      //     "Content-Type": "application/json"
      //   }
      // });

      // console.log(`Response status: ${response.status} ${response.statusText}`);
      
      // if (!response.ok) {
      //   const errorText = await response.text();
      //   console.error("Task Center API error:", errorText);
      //   return res.status(response.status).json({ 
      //     message: `Task Center API error: ${response.statusText}`,
      //     details: errorText
      //   });
      // }

      // const responseText = await response.text();
      // console.log(`Response text (first 200 chars): ${responseText.substring(0, 200)}`);
      
      // const taskCenterTasks: TaskCenterTask[] = JSON.parse(responseText);
      const taskCenterTasks: TaskCenterTask[] = await getTaskFromTaskCenter();
      // Clear existing tasks first
      await storage.clearAllTasks();
      
      // Process and store tasks from Task Center
      const createdTasks = [];
      for (const tcTask of taskCenterTasks) {
        try {
          const taskData: InsertTask = {
            id: tcTask.id,
            name: tcTask.name || `Task ${tcTask.id}`,
            description: tcTask.description || '',
            profileId: tcTask.profile?.id,
            scriptId: tcTask.script?.id,
            status: tcTask.status || 'NEW',                        
            profile: tcTask.profile ? {
              ...tcTask.profile,
              customField: typeof tcTask.profile.customField === 'string' ? 
              JSON.parse(tcTask.profile.customField) : 
              tcTask.profile.customField
            } : null,
            script: tcTask.script || null,
            request: typeof tcTask.request === 'string' ? JSON.parse(tcTask.request) : tcTask.request || null,
            response: typeof tcTask.response === 'string' ? JSON.parse(tcTask.response) : tcTask.response || null
          };
          const validatedData = insertTaskSchema.parse(taskData);
          const createdTask = await storage.createTask(validatedData);
          createdTasks.push(createdTask);                    
        } catch (validationError) {
          console.error("Task validation error:", validationError);
          console.log("tcTask.request", tcTask.request);
          console.log("tcTask.response", tcTask.response);
          // console.error("Task data:", tcTask);
        }
      }    

      res.json({ 
        message: "Successfully fetched and stored tasks from Task Center",
        // count: createdTasks.length,
        // tasks: createdTasks
      });

    } catch (error) {
      console.error("Fetch from Task Center error:", error);
      res.status(500).json({ 
        message: "Failed to fetch from Task Center",
        error: (error as Error)?.message || 'Unknown error'
      });
    }
  });

  // Update task to Task Center
  // app.post('/api/tasks/update-to-task-center', async (req, res) => {
  //   try {
  //     const { taskId, status, response } = req.body;
      
  //     if (!process.env.TASK_CENTER_URL || !process.env.TASK_CENTER_API_KEY) {
  //       return res.status(400).json({ 
  //         message: 'Task Center configuration missing',
  //         details: {
  //           hasUrl: !!process.env.TASK_CENTER_URL,
  //           hasKey: !!process.env.TASK_CENTER_API_KEY
  //         }
  //       });
  //     }
      
  //     const updateUrl = `${process.env.TASK_CENTER_URL}/api/tasks/${taskId}/update`;
  //     const updateResponse = await fetch(updateUrl, {
  //       method: 'POST',
  //       headers: {
  //         'Authorization': `Bearer ${process.env.TASK_CENTER_API_KEY}`,
  //         'Content-Type': 'application/json'
  //       },
  //       body: JSON.stringify({
  //         status,
  //         response: typeof response === 'string' ? response : JSON.stringify(response)
  //       })
  //     });
      
  //     if (!updateResponse.ok) {
  //       throw new Error(`Task Center update failed with status ${updateResponse.status}`);
  //     }
      
  //     res.json({ message: 'Task updated successfully in Task Center' });
  //   } catch (error) {
  //     console.error('Error updating task to Task Center:', error);
  //     res.status(500).json({ 
  //       message: 'Failed to update task to Task Center',
  //       error: (error as Error).message
  //     });
  //   }
  // });

  // Get task log content
  app.get("/api/tasks/:id/log", (req, res) => getLog(req, res, true));

  // Get task output folder
  app.get("/api/tasks/:id/output", (req, res) => getOutput(req, res, true));

  // Serve task output files (images, etc.)
  app.get("/api/tasks/:id/output/:filename", (req, res) => getOutputFile(req, res, true));

  // Clear task data endpoint - removes profile folder and resets dedicatedProfileId
  app.post("/api/tasks/:id/clear", async (req, res) => {
    try {
      // const taskId = parseInt(req.params.id);
      // const task = await storage.getTask(taskId);
      
      // if (!task) {
      //   return res.status(404).json({ message: "Task not found" });
      // }

      // const profileData = task.profileData as TaskCenterTask['profile'] | null;
      // const dedicatedProfileId = profileData?.dedicatedProfileId ?? null;

      // const folderName = task.id.toString();
      // const taskProfilePath = path.join(TASKS_PROFILE, folderName);
      
      // // Remove task profile folder if it exists
      // try {
      //   await fs.promises.rm(taskProfilePath, { recursive: true, force: true });
      //   console.log(`[Task ${taskId}] Removed profile folder: ${taskProfilePath}`);
      // } catch (removeError) {
      //   console.log(`[Task ${taskId}] No profile folder to remove or removal failed:`, (removeError as Error).message);
      // }

      // res.json({ 
      //   message: "Task data cleared successfully",
      //   clearedFolder: taskProfilePath,
      //   resetDedicatedProfile: !!dedicatedProfileId
      // });

    } catch (error) {
      console.error(`[Task Clear] Error clearing task ${req.params.id}:`, error);
      res.status(500).json({ 
        message: "Failed to clear task data",
        error: (error as Error)?.message || 'Unknown error'
      });
    }
  });

  // Stop task execution
  app.post("/api/tasks/:id/stop", async (req, res) => {
    try {
      const taskId = parseInt(req.params.id);
      const task = await storage.getTask(taskId);
      if (!task) {
        return res.status(404).json({ message: "Task not found" });
      }
              
      // Terminate Chrome processes using this task's profile
      if(task.profileId){
        const profileDir = path.join(TASKS_PROFILE, task.profileId?.toString() || "", "chrome-profile");
        await killChromeProcessesUsingProfile(profileDir);
        console.log(`[Task ${taskId}] Chrome processes terminated`);
      }
         
      // Log stop action to script.log      
      try {
        const taskPath = await getTaskPathFromTaskId(taskId);
        if(taskPath){
          const logPath = path.join(taskPath, "script.log");
          const timestamp = new Date().toISOString();
          const stopMessage = `\n=== Task Execution STOPPED ${timestamp} ===\nExecution was manually stopped by user.\nChrome processes terminated.\n=== End Stop Log ===\n`;

          await fs.promises.appendFile(logPath, stopMessage, "utf8");
          console.log(`[Task ${taskId}] Stop action logged to script.log`);
        }
      } catch (logError) {
        console.error(`[Task ${taskId}] Failed to log stop action:`, logError);
      }

      // Update status to storage and Task Center
      await storage.updateTask(taskId, { status: "FAILED" });
      await updateTaskCenter(taskId.toString(), "FAILED", null);

      res.json({ message: "Task execution stopped" });
    } catch (error) {
      console.error("Stop task error:", error);
      res.status(500).json({ message: "Failed to stop task" });
    }
  });
}