import { storage } from "../services/storage";
import path from "path";
import { LOCAL_PROFILE, TASKS_PROFILE } from "./scriptManager";

/**
 * Get profile ID associated with a task ID
 */
export async function getTaskPathFromTaskId(taskId: number): Promise<string | null> {
    try {
      // Get task from storage directly instead of API call
      const task = await storage.getTask(taskId);
      
      if (!task) {
        console.error(`Task ${taskId} not found`);
        return null;
      }
      
      if ((task.profile as any).dedicatedProfileId) {      
        return path.join(LOCAL_PROFILE, (task.profile as any).dedicatedProfileId.toString(), `task-${taskId}`);
        
      }
      
      if (task.profileId) {
        return path.join(TASKS_PROFILE, task.profileId.toString(), `task-${taskId}`);
      }
      
      return null;
    } catch (error) {
      console.error(`Error getting task path for task ${taskId}:`, error);
      return null;
    }
  }
