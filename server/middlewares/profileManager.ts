import fsPromises from "fs/promises";
import path from "path";
import type { Profile } from '@shared/schema';
import {
  executeScript,
  readProfileConfig,
  validateScript,
  killChromeProcessesUsingProfile
} from "../executions/execution";
import { LOCAL_PROFILE } from "./scriptManager";
import { storage } from "../services/storage";
import { ExecutionResult, ExecutionConfig } from "../executions/executionTypes";


export class ProfileManager {
  async ensureProfilesDirectory(): Promise<void> {
    try {
      await fsPromises.access(LOCAL_PROFILE);
    } catch {
      await fsPromises.mkdir(LOCAL_PROFILE, { recursive: true });
    }
  }

  async createProfileFolder(profile: Profile): Promise<string> {
    await this.ensureProfilesDirectory();

    // Create folder name using only profile ID
    const profilePath = path.join(LOCAL_PROFILE, profile.id.toString());

    try {
      await fsPromises.mkdir(profilePath, { recursive: true });
      await fsPromises.mkdir(path.join(profilePath, "local"), { recursive: true });

      // Create config.json with profile information
      const configData = {
        id: profile.id.toString(),
        name: profile.name,
        isHeadless: profile.isHeadless || false,
        isIncognito: profile.isIncognito || false,
        description: profile.description || `Automatically generated profile ${profile.id}`,
        userAgent: this.getProfileUserAgent(profile),
        customUserAgent: profile.customUserAgent || "",
        viewportWidth: profile.viewportWidth || 1280,
        viewportHeight: profile.viewportHeight || 720,
        timezone: profile.timezone || "America/New_York",
        language: profile.language || "en-US",
        useProxy: profile.useProxy || false,
        proxyType: profile.proxyType || "http",
        proxyHost: profile.proxyHost || "",
        proxyPort: profile.proxyPort || "",
        proxyUsername: profile.proxyUsername || "",
        proxyPassword: profile.proxyPassword || "",
        customField: profile.customField ?? {},
        created: new Date(profile.created).toISOString(),
        lastModified: new Date().toISOString(),
        status: "READY"
      };

      await fsPromises.writeFile(
        path.join(profilePath, 'config.json'),
        JSON.stringify(configData, null, 2),
        'utf8'
      );

      // Create default script.js
      await fsPromises.writeFile(
        path.join(profilePath,"local", 'script.js'),
        `// Browser Automation Script for ${profile.name}
await page.goto("https://example.com");
console.log("Page title:", await page.title());

await page.screenshot({
  path: "output/screenshot-${profile.id}.png",
  fullPage: true,
});
console.log("Screenshot saved successfully!");
`,
        'utf8'
      );

      return profilePath;
    } catch (error) {
      console.error(`Failed to create profile folder for ${profile.name}:`, error);
      throw new Error(`Failed to create profile folder: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  async loadAllProfilesFromFolder(): Promise<Profile[]> {
    try {
      await this.ensureProfilesDirectory();
      const profiles: Profile[] = [];
      const items = await fsPromises.readdir(LOCAL_PROFILE);

      for (const item of items) {
        // Skip non-numeric folder names and files
        if (!item.match(/^\d+$/)) continue;
        const profilePath = path.join(LOCAL_PROFILE, item);
        const configPath = path.join(profilePath, 'config.json');

        try {
          // Check if config.json exists
          const configData = await fsPromises.readFile(configPath, 'utf8');
          const config = JSON.parse(configData);

          const profile: Profile = {
            id: parseInt(config.id),
            name: config.name,
            description: config.description || null,
            isHeadless: config.isHeadless || false,
            isIncognito: config.isIncognito || false,
            browser: config.browser || 'chrome-windows',
            userAgent: config.userAgent || null,
            customUserAgent: config.customUserAgent || null,
            viewportWidth: config.viewportWidth || 1280,
            viewportHeight: config.viewportHeight || 720,
            timezone: config.timezone || "America/New_York",
            language: config.language || "en-US",
            useProxy: config.useProxy || false,
            proxyType: config.proxyType || "http",
            proxyHost: config.proxyHost || null,
            proxyPort: config.proxyPort || null,
            proxyUsername: config.proxyUsername || null,
            proxyPassword: config.proxyPassword || null,
            customField: config.customField ?? {},
            status: config.status || 'READY', // Load status from config or default
            created: new Date(config.created || new Date().toISOString()),
            lastUsed: null
          };

          profiles.push(profile);
        } catch (error) {
          console.warn(`Failed to load profile from folder ${item}:`, error);
        }
      }

      // Sort profiles by ID
      return profiles.sort((a, b) => a.id - b.id);
    } catch (error) {
      console.error('Failed to load profiles from folder:', error);
      return [];
    }
  }

  async getProfileFolder(profileId: number): Promise<string | null> {
    try {
      await this.ensureProfilesDirectory();

      // First try the simple ID format (1, 2, 3, etc.)
      const simplePath = path.join(LOCAL_PROFILE, profileId.toString());
      try {
        await fsPromises.access(simplePath);
        return simplePath;
      } catch {
        // Folder with simple ID doesn't exist, search by config.json
      }

      // Search all folders to find profile by ID in config.json
      const items = await fsPromises.readdir(LOCAL_PROFILE);
      for (const item of items) {
        const profilePath = path.join(LOCAL_PROFILE, item);
        const configPath = path.join(profilePath, 'config.json');

        try {
          const stats = await fsPromises.stat(profilePath);
          if (stats.isDirectory() && (await fsPromises.access(configPath).then(() => true).catch(() => false))) {
            const configContent = await fsPromises.readFile(configPath, 'utf-8');
            const config = JSON.parse(configContent);
            if (parseInt(config.id) === profileId) {
              return profilePath;
            }
          }
        } catch (error) {
          // Skip invalid folders/configs
          continue;
        }
      }

      return null;
    } catch (error) {
      console.error(`Failed to find profile folder for ID ${profileId}:`, error);
      return null;
    }
  }

  async deleteProfileFolder(profileId: number): Promise<void> {
    try {
      const profilePath = path.join(LOCAL_PROFILE, profileId.toString());
      await fsPromises.rm(profilePath, { recursive: true, force: true });
      console.log(`Deleted profile folder: ${profilePath}`);
    } catch (error) {
      console.error(`Failed to delete profile folder for ID ${profileId}:`, error);
      // Don't throw error for cleanup operations
    }
  }

  async updateProfileInfo(profile: Profile): Promise<void> {
    const profilePath = await this.getProfileFolder(profile.id);
    if (!profilePath) return;

    try {
      const configPath = path.join(profilePath, 'config.json');
      const configData = {
        id: profile.id.toString(),
        name: profile.name,
        description: profile.description || `Automatically generated profile ${profile.id}`,
        isHeadless: profile.isHeadless || false,
        isIncognito: profile.isIncognito || false,
        userAgent: this.getProfileUserAgent(profile),
        customUserAgent: profile.customUserAgent || "",
        viewportWidth: profile.viewportWidth || 1280,
        viewportHeight: profile.viewportHeight || 720,
        timezone: profile.timezone || "America/New_York",
        language: profile.language || "en-US",
        useProxy: profile.useProxy || false,
        proxyType: profile.proxyType || "http",
        proxyHost: profile.proxyHost || "",
        proxyPort: profile.proxyPort || "",
        proxyUsername: profile.proxyUsername || "",
        proxyPassword: profile.proxyPassword || "",
        customField: profile.customField ?? {},
        created: new Date(profile.created).toISOString(),
        lastModified: new Date().toISOString()
      };

      await fsPromises.writeFile(configPath, JSON.stringify(configData, null, 2), 'utf8');
    } catch (error) {
      console.error(`Failed to update profile info for ID ${profile.id}:`, error);
    }
  }

   // Helper function to update profile status in config.json
  async updateProfileStatusInConfig(profileId: number, status: string) {
    try {
      const configPath = path.join(LOCAL_PROFILE, profileId.toString(), 'config.json');

      // Read existing config
      const configData = await fsPromises.readFile(configPath, 'utf8');
      const config = JSON.parse(configData);

      // Update status
      config.status = status;

      // Write back to file
      await fsPromises.writeFile(configPath, JSON.stringify(config, null, 2));
      console.log(`Updated profile ${profileId} status to ${status} in config.json`);
    } catch (error) {
      console.error(`Failed to update status in config.json for profile ${profileId}:`, error);
    }
  }

  private getProfileUserAgent(profile: Profile): string {
    // Use custom user agent if provided, otherwise use default based on browser type
    if (profile.customUserAgent) {
      return profile.customUserAgent;
    }

    const userAgents = {
      'chrome-windows': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'chrome-linux': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      'firefox-windows': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:120.0) Gecko/20100101 Firefox/120.0',
      'firefox-linux': 'Mozilla/5.0 (X11; Linux x86_64; rv:120.0) Gecko/20100101 Firefox/120.0',
      'edge-windows': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
      'safari-mac': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Version/17.0 Safari/537.36'
    };

    return userAgents[profile.browser as keyof typeof userAgents] || userAgents['chrome-windows'];
  }  
}

export async function runProfileById(id: number): Promise<ExecutionResult> {
  const profileManager: ProfileManager = new ProfileManager();
  try {
    // Update profile status to RUNNING
    await storage.updateProfile(id, { status: "RUNNING" });
    await profileManager.updateProfileStatusInConfig(id, "RUNNING");

    const profile = await storage.getProfile(id);

    if (!profile) {
      return {
        status: "FAILED",
        message: "Profile not found",
        duration: 0,
        timestamp: new Date().toISOString(),
        browserType: "",
        profileId: id,
        profileName: "",
        error: "Profile not found"
      };
    }

      // Profile will be updated to COMPLETED or FAILED after execution

      console.log(
        `[Profile ${id}] Starting browser automation for: ${profile.name}`,
      );

      // Using local profileManager instance


      // Read profile configuration
      const profilePath = await profileManager.getProfileFolder(id);
      if (!profilePath) {
        return {
          status: "FAILED",
          message: "Profile folder not found",
          duration: 0,
          timestamp: new Date().toISOString(),
          browserType: "",
          profileId: id,
          profileName: profile?.name || "",
          error: "Profile folder not found"
        };
      }
      const taskPath = path.join(profilePath, "local");;

      // Read profile configuration using shared utility
      const profileConfig = await readProfileConfig(profilePath, profile);

      // Prepare execution config
      const executionConfig: ExecutionConfig = {
        id: id.toString(),
        profileId: id,
        name: profile.name,
        isHeadless: profileConfig.isHeadless || false,
        isIncognito: profileConfig.isIncognito || false,
        userAgent: profileConfig.userAgent || "chrome-windows",
        viewportWidth: profileConfig.viewportWidth || 1280,
        viewportHeight: profileConfig.viewportHeight || 720,
        timezone: profileConfig.timezone || "UTC",
        language: profileConfig.language || "en-US",
        useProxy: profileConfig.useProxy || false,
        proxyType: profileConfig.proxyType || "http",
        proxyHost: profileConfig.proxyHost || "",
        proxyPort: profileConfig.proxyPort || "",
        proxyUsername: profileConfig.proxyUsername,
        proxyPassword: profileConfig.proxyPassword,
        chromeProfilePath: path.join(profilePath, "chrome-profile"),
        scriptPath: path.join(taskPath, "script.js"),
        requestPath: path.join(taskPath, "request.json")
      };

      // Execute script using shared function
      const result = await executeScript(
        executionConfig,
        profilePath,
        taskPath,
        "profile",
        id
      );

      return result;      
    } catch (error) {
      console.error("Launch profile error:", error);
      // Update profile status to FAILED on error
      try {
        await storage.updateProfile(id, { status: "FAILED" });
        await profileManager.updateProfileStatusInConfig(id, "FAILED");
      } catch (statusError) {
        console.error("Failed to update profile status:", statusError);
      }
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        status: "FAILED",
        message: "Failed to launch profile",
        duration: 0,
        timestamp: new Date().toISOString(),
        browserType: "",
        profileId: id,
        profileName: "",
        error: errorMessage
      };
    }
}
  