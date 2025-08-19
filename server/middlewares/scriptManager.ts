import * as path from 'path';
import { storage } from '../services/storage';
// Centralized constants for the application
export const ORIGINAL_CWD = process.cwd();
export const LOCAL_PROFILE = path.join(ORIGINAL_CWD, 'storage', 'local');
export const TASKS_PROFILE = path.join(ORIGINAL_CWD, 'storage', 'tasks');

// Changable states
export let browserType: "puppeteer" | "playwright" = "puppeteer"; 
export async function isTaskRunning(taskId: number): Promise<boolean> {
    const tasks = await storage.getTasks();
    return tasks.filter((task: any) => task.id === taskId && task.status === 'RUNNING').length > 0;
}

export async function isProfileReady(profileId: number): Promise<boolean> {
    const tasks = await storage.getTasks();
    return tasks.filter((task: any) => task.profile === profileId && task.status === 'READY').length > 0;
}

export async function isProfileRunning(profileId: number): Promise<boolean> {
    const profiles = await storage.getProfiles();
    return profiles.filter((profile: any) => profile.id === profileId && profile.status === 'RUNNING').length > 0;
}

export async function getRunningTaskCount(): Promise<number> {
    const tasks = await storage.getTasks();
    return tasks.filter((task: any) => task.status === 'RUNNING').length;
}

export async function getRunningProfileCount(): Promise<number> {
    const profiles = await storage.getProfiles();
    return profiles.filter((profile: any) => profile.status === 'RUNNING').length;
}
// export function addRunningScripts(type: string, id: number){    
//     const index = runningScripts.indexOf(`${type}-${id}`);
//     if (index > -1) {
//         console.log(`Script of ${type}-${id} is already running`);
//         return false;        
//     }
//     runningScripts.push(`${type}-${id}`);
//     console.log(`Running script of ${type}-${id}`);
//     return true;
// }

// export function removeRunningScripts(type: string, id: number){
//     const index = runningScripts.indexOf(`${type}-${id}`);
//     if (index > -1) {    
//         console.log(`Running script of ${type}-${id}`);
//         runningScripts.splice(index, 1);
//         return true;
//     }else{
//         console.log(`Script of ${type}-${id} is not running`);
//         return false;
//     }
    
// }


