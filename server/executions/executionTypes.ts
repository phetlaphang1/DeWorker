export interface ExecutionConfig {
  id: string;
  profileId: string | number;
  name: string;
  description: string | null;
  isHeadless: boolean | false;
  isIncognito: boolean | false;
  userAgent: string | null;
  customUserAgent: string | null;
  viewportWidth: number | 1280;
  viewportHeight: number | 720;
  timezone: string | "America/New_York";
  language: string | "en-US";
  useProxy: boolean | false;
  proxyType: string | "http";
  proxyHost: string | null;
  proxyPort: string | null;
  proxyUsername?: string | null;
  proxyPassword?: string | null;
  customField: JSON | {};
  chromeProfilePath: string;
  scriptPath: string;
  requestPath: string;    
}

export interface ExecutionResult {
  status: "COMPLETED" | "FAILED";
  message: string;
  duration: number;
  timestamp: string;
  browserType: string;
  profileId: string | number;
  profileName: string;
  error?: string;
}