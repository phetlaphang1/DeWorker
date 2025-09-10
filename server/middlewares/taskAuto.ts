import * as config from "../config";
import { loaddAllTasksFromCenter } from "./taskManager";
import { runTaskById } from "./taskManager";
import * as utils  from "./utils";    

export async function autoRunTask() {  
    if (config.AUTO_RUN_TASK_ENABLE != true) {return}
    console.log("Auto run task...", config.AUTO_RUN_TASK_INTERVAL);
    try {      
      if (await utils.getRunningTaskCount() >= config.AUTO_RUN_TASK_PARRALEL) {
        console.log("Auto run is disabled because there are running scripts");
        return;
      }
      const tasks = await loaddAllTasksFromCenter();   
      if(!tasks){
        console.log("No tasks found");
        return;
      }   
      
      const task = await getTaskToRun(tasks);   
      if(!task){
        console.log("No task could be executed");
        return;
      }else{
        try {                    
          await runTaskById(task.id);
        } catch (error) {
          console.error(`Failed to auto-run task ${task.id}:`, error);
        }
      }     
    
    } catch (error) {
      console.error('Auto-run error:', error);
    }
  };
  
async function getTaskToRun(tasks: any){
let task = null;
for (const centerTask of tasks ) {
    if (centerTask.status === 'READY') {
    if(centerTask?.profileId && await utils.isRunningProfileOfTask(centerTask?.profileId)){
        console.log(`Profile ${centerTask?.profileId} of Task ${centerTask.id} is already running`);
        continue;
    }else{
        task = centerTask;      
        return task;
    }      
    }
}
return task;
}
