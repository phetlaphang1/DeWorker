import { Profile } from "../../shared/schema";

export interface ExecutionConfig {
  type: string,  
  taskId: number,  
  profileId: number,
  taskPath: string,
  profilePath: string,
  profile: Profile,
  // scriptPath: string;  
  // requestPath: string;        
}

export interface ExecutionResult {
  status: "COMPLETED" | "FAILED";
  message: string;
  duration: number;
  timestamp: string;
  browserType: string;
  profileId: string | number;
  profileName: string;
  details?: any;
  error?: string;
}