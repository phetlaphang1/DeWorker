import type { Task } from '@shared/schema';

export const getLastExecutionTime = (task: Task) => {
  return task.updatedAt ? new Date(task.updatedAt).toISOString() : null;
};

export const formatExecutionTimeAgo = (timeString: string) => {
  try {
    const executionTime = new Date(timeString);
    const now = new Date();
    const diffInSeconds = Math.floor((now.getTime() - executionTime.getTime()) / 1000);

    if (diffInSeconds < 60) {
      return `${diffInSeconds}s ago`;
    } else if (diffInSeconds < 3600) {
      const minutes = Math.floor(diffInSeconds / 60);
      return `${minutes}m ago`;
    } else if (diffInSeconds < 86400) {
      const hours = Math.floor(diffInSeconds / 3600);
      return `${hours}h ago`;
    } else {
      const days = Math.floor(diffInSeconds / 86400);
      return `${days}d ago`;
    }
  } catch (error) {
    return timeString;
  }
};

export const getDedicatedProfileId = (task: Task): number | null => {
  return (task as any).dedicatedProfileId || task.profileId || null;
};

export const getDedicatedProfileName = (task: Task): string | null => {
  return (task as any).dedicatedProfileName || null;
};

export const searchAllTaskInfo = (task: Task, searchTerm: string): boolean => {
  if (!searchTerm) return true;
  
  const search = searchTerm.toLowerCase();
  
  // Search in basic task properties
  if (task.name?.toLowerCase().includes(search)) return true;
  if (task.id.toString().includes(search)) return true;
  if (task.status?.toLowerCase().includes(search)) return true;
  
  // Search in profile name
  const profileName = getDedicatedProfileName(task) || (task as any).profile?.name;
  if (profileName?.toLowerCase().includes(search)) return true;
  
  // Search in script name
  const scriptName = (task as any).script?.name;
  if (scriptName?.toLowerCase().includes(search)) return true;
  
  // Search in request data
  const requestData = (task as any).requestData;
  if (requestData) {
    const requestString = JSON.stringify(requestData).toLowerCase();
    if (requestString.includes(search)) return true;
  }
  
  // Search in response data
  const responseData = (task as any).responseData;
  if (responseData) {
    const responseString = JSON.stringify(responseData).toLowerCase();
    if (responseString.includes(search)) return true;
  }
  
  return false;
};