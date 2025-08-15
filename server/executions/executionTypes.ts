export interface ExecutionConfig {
  id: string;
  profileId: string | number;
  name: string;
  isHeadless: boolean;
  isIncognito: boolean;
  userAgent: string;
  viewportWidth: number;
  viewportHeight: number;
  timezone: string;
  language: string;
  useProxy: boolean;
  proxyType: string;
  proxyHost: string;
  proxyPort: string;
  proxyUsername?: string;
  proxyPassword?: string;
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