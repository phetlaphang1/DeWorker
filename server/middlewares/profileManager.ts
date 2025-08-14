import fsPromises from "fs/promises";
import path from "path";
import type { Profile } from '@shared/schema';
import { LOCAL_PROFILE } from "../services/constants";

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

  async getOutputFolder(profileId: number): Promise<{ path: string; files: any[] }> {
    try {
      const profilePath = path.join(LOCAL_PROFILE, profileId.toString());
      const outputPath = path.join(profilePath, 'output');

      // Check if output folder exists
      const outputExists = await fsPromises.access(outputPath).then(() => true).catch(() => false);

      if (!outputExists) {
        return {
          path: outputPath,
          files: []
        };
      }

      // Read all files in the output directory
      const files = await fsPromises.readdir(outputPath, { withFileTypes: true });
      const fileList = await Promise.all(
        files.map(async (file) => {
          try {
            const filePath = path.join(outputPath, file.name);
            const stats = await fsPromises.stat(filePath);
            
            return {
              name: file.name,
              size: stats.size,
              type: file.isDirectory() ? 'directory' : 'file',
              modified: stats.mtime,
              isImage: ['.png', '.jpg', '.jpeg', '.gif'].includes(path.extname(file.name).toLowerCase())
            };
          } catch (error) {
            console.error(`Error reading file stats for ${file.name}:`, error);
            return {
              name: file.name,
              size: 0,
              type: 'unknown',
              modified: null,
              isImage: false
            };
          }
        })
      );

      return {
        path: outputPath,
        files: fileList.sort((a, b) => a.name.localeCompare(b.name))
      };
    } catch (error) {
      console.error(`Error reading output folder for profile ${profileId}:`, error);
      return {
        path: path.join(LOCAL_PROFILE, profileId.toString(), 'output'),
        files: []
      };
    }
  }

  async getLogFile(profileId: number): Promise<string | null> {
    const profilePath = path.join(LOCAL_PROFILE, profileId.toString());
    const logPath = path.join(profilePath, 'script.log');

    try {
      const logContent = await fsPromises.readFile(logPath, 'utf-8');
      return logContent;
    } catch (error) {
      // Log file doesn't exist or can't be read
      return null;
    }
  }

  async writeLogFile(profileId: number, logContent: string): Promise<void> {
    const profilePath = path.join(LOCAL_PROFILE, profileId.toString());
    const logPath = path.join(profilePath, 'script.log');

    try {
      // Append to existing log file or create new one
      const timestamp = new Date().toISOString();
      const logEntry = `\n=== Script Execution ${timestamp} ===\n${logContent}`;
      await fsPromises.appendFile(logPath, logEntry);
      console.log(`Log saved for profile ${profileId}`);
    } catch (error) {
      console.error(`Error writing log file for profile ${profileId}:`, error);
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
