import fsPromises from "fs/promises";
import path from "path";
import type { Profile } from '@shared/schema';
import { ORIGINAL_CWD, LOCAL_PROFILE } from "../services/constants";
import { Express, Request } from "express";
import { storage } from "../services/storage";
import fs from "fs";
import {
  executeScript,
  readProfileConfig,
  validateScript,
  killChromeProcessesUsingProfile
} from "../services/executions/execution";
import { ExecutionConfig } from "../services/executions/executionTypes";
import { getLog, getOutput, getOutputFile } from "../services/api";
import { ProfileManager } from "./profileManager";

// Create instance of ProfileManager
const profileManager = new ProfileManager();

export function registerProfileRoutes(app: Express) {

  // Helper function to update profile status in config.json
  async function updateProfileStatusInConfig(profileId: number, status: string) {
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
  // Create new profile
  app.post("/api/profiles", async (req, res) => {
    try {
      // Ensure the profile has a proper name and description
      const profileData = {
        ...req.body,
        name: req.body.name || `New Profile ${Date.now()}`,
        description: req.body.description || "New profile",
      };

      const profile = await storage.createProfile(profileData);
      console.log(`Created new profile: ${profile.name} (ID: ${profile.id})`);

      // Create the profile folder structure
      try {
        console.log(`Attempting to create profile folder for ID: ${profile.id}`);
        const folderPath = await profileManager.createProfileFolder(profile);
        console.log(`Successfully created profile folder at: ${folderPath}`);
      } catch (folderError: any) {
        console.error(`Failed to create profile folder for ID ${profile.id}:`, folderError.message);
        console.error(`Full error:`, folderError);
        // If folder creation fails, still return the profile but log the error
      }

      res.json(profile);
    } catch (error) {
      console.error("Create profile error:", error);
      res.status(500).json({ message: "Failed to create profile" });
    }
  });

  // Get all profiles
  app.get("/api/profiles", async (req, res) => {
    try {
      // Load profiles directly from file system to ensure all existing profiles are included
      const fileSystemProfiles = await profileManager.loadAllProfilesFromFolder();

      // Sync loaded profiles with in-memory storage
      for (const profile of fileSystemProfiles) {
        const existingProfile = await storage.getProfile(profile.id);
        if (!existingProfile) {
          // Profile exists in file system but not in memory, add it to storage with original ID
          await storage.createProfile({
            ...profile, // This includes the original profile.id
            id:profile.id,
            name: profile.name,
            description: profile.description,
            browser: profile.browser,
            userAgent: profile.userAgent,
            customUserAgent: profile.customUserAgent,
            viewportWidth: profile.viewportWidth,
            viewportHeight: profile.viewportHeight,
            timezone: profile.timezone,
            language: profile.language,
            useProxy: profile.useProxy,
            proxyType: profile.proxyType,
            proxyHost: profile.proxyHost,
            proxyPort: profile.proxyPort,
            proxyUsername: profile.proxyUsername,
            proxyPassword: profile.proxyPassword,
            customField: profile.customField
          } as any);
        }
      }

      // Return profiles from storage (which includes updated status) instead of file system
      const storageProfiles = await storage.getProfiles();

      // Merge customField from config.json files for each profile
      const profilesWithCustomFields = await Promise.all(
        storageProfiles.map(async (profile) => {
          try {
            const configPath = path.join(LOCAL_PROFILE, profile.id.toString(), 'config.json');
            const configData = await fsPromises.readFile(configPath, 'utf8');
            const config = JSON.parse(configData);

            return {
              ...profile,
              customField: config.customField || profile.customField || {}
            };
          } catch (configError) {
            // If config.json doesn't exist or can't be read, return profile without customField
            return profile;
          }
        })
      );

      res.json(profilesWithCustomFields);
    } catch (error) {
      console.error("Get profiles error:", error);
      res.status(500).json({ message: "Failed to get profiles" });
    }
  });

  // Get specific profile by ID
  app.get("/api/profiles/:id", async (req, res) => {
    try {
      const profileId = parseInt(req.params.id);
      if (isNaN(profileId)) {
        return res.status(400).json({ error: "Invalid profile ID" });
      }

      const profile = await storage.getProfile(profileId);
      if (!profile) {
        return res.status(404).json({ error: "Profile not found" });
      }

      // Also load customField from config.json file
      try {
        const configPath = path.join(LOCAL_PROFILE, profileId.toString(), 'config.json');
        const configData = await fsPromises.readFile(configPath, 'utf8');
        const config = JSON.parse(configData);

        // Merge customField from config.json into profile response
        const profileWithCustomField = {
          ...profile,
          customField: config.customField || profile.customField || {}
        };

        res.json(profileWithCustomField);
      } catch (configError: any) {
        // If config.json doesn't exist or can't be read, return profile without customField
        console.warn(`Could not load config.json for profile ${profileId}:`, configError.message);
        res.json(profile);
      }
    } catch (error) {
      console.error("Error fetching profile:", error);
      res.status(500).json({ error: "Failed to fetch profile" });
    }
  });

  // Update profile
  app.put("/api/profiles/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const profile = await storage.updateProfile(id, req.body);

      if (!profile) {
        return res.status(404).json({ message: "Profile not found" });
      }

      // Also update the profile folder configuration
      try {
        await profileManager.updateProfileInfo(profile);
      } catch (folderError: any) {
        console.warn(`Failed to update profile folder: ${folderError.message}`);
      }

      res.json(profile);
    } catch (error) {
      console.error("Update profile error:", error);
      res.status(500).json({ message: "Failed to update profile" });
    }
  });

  // Delete profile
  app.delete("/api/profiles/:id", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const success = await storage.deleteProfile(id);

      if (!success) {
        return res.status(404).json({ message: "Profile not found" });
      }

      // Also delete the profile folder
      try {
        await profileManager.deleteProfileFolder(id);
      } catch (folderError: any) {
        console.warn(`Failed to delete profile folder: ${folderError.message}`);
      }

      res.json({ message: "Profile deleted successfully" });
    } catch (error) {
      console.error("Delete profile error:", error);
      res.status(500).json({ message: "Failed to delete profile" });
    }
  });

  // Get profile script
  app.get("/api/profiles/:id/script", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const profile = await storage.getProfile(id);

      if (!profile) {
        return res.status(404).json({ message: "Profile not found" });
      }


      const profileFolder = await profileManager.getProfileFolder(id);

      if (!profileFolder) {
        return res.status(404).json({ message: "Profile folder not found" });
      }

      const scriptPath = path.join(profileFolder, "local", "script.js");
      let content = "";

      try {
        content = await fs.promises.readFile(scriptPath, "utf8");
      } catch (error) {
        // Create empty script file if it doesn't exist
        content = `// Browser Automation Script for ${profile.name}
// You can use the following variables:
// - browser: Puppeteer browser instance
// - page: Use browser.newPage() to create a new page


`;
        await fs.promises.writeFile(scriptPath, content, "utf8");
      }

      res.json({ content });
    } catch (error) {
      console.error("Get script error:", error);
      res.status(500).json({ message: "Failed to get script" });
    }
  });

  // Update profile script
  app.put("/api/profiles/:id/script", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const { content } = req.body;
      const profile = await storage.getProfile(id);

      if (!profile) {
        return res.status(404).json({ message: "Profile not found" });
      }


      const profilePath = await profileManager.getProfileFolder(id);

      if (!profilePath) {
        return res.status(404).json({ message: "Profile folder not found" });
      }

      const scriptPath = path.join(profilePath, "local", "script.js");
      await fs.promises.writeFile(scriptPath, content, "utf8");

      res.json({ message: "Script updated successfully" });
    } catch (error) {
      console.error("Update script error:", error);
      res.status(500).json({ message: "Failed to update script" });
    }
  });

  // Launch profile
  app.post("/api/profiles/:id/launch", async (req: Request<{id: string}, any, any, {headless?: string}>, res) => {
    const id = parseInt(req.params.id);
    const headless = req.query.headless === 'true';

    try {

      // Update profile status to COMPLETED
      await storage.updateProfile(id, { status: "RUNNING" });
      await updateProfileStatusInConfig(id, "RUNNING");

      const profile = await storage.getProfile(id);

      if (!profile) {
        return res.status(404).json({ message: "Profile not found" });
      }

      // Profile will be updated to COMPLETED or FAILED after execution

      console.log(
        `[Profile ${id}] Starting browser automation for: ${profile.name} (headless: ${headless})`,
      );

      // Using local profileManager instance


      // Read profile configuration
      const profilePath = await profileManager.getProfileFolder(id);
      if (!profilePath) {
        return res.status(404).json({ message: "Profile folder not found" });
      }
      const taskPath = path.join(profilePath, "local");;

      // Read profile configuration using shared utility
      const profileConfig = await readProfileConfig(profilePath, profile);

      // Prepare execution config
      const executionConfig: ExecutionConfig = {
        id: id.toString(),
        profileId: id,
        name: profile.name,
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
        headless: false, // Default to false for profile launches
        chromeProfilePath: path.join(profilePath, "chrome-profile"),
        scriptPath: path.join(taskPath, "script.js"),
        requestPath: path.join(taskPath, "request.json")
      };

      // Execute script using shared function
      const result = await executeScript(
        executionConfig,
        profilePath,
        taskPath,
        `[Profile ${id}]`,
        headless,
      );

      // This will be updated after execution result

      if (result && result.status === "COMPLETED") {
        // Update profile status to COMPLETED
        await storage.updateProfile(id, { status: "COMPLETED" });
        await updateProfileStatusInConfig(id, "COMPLETED");

        res.json({
          message: `Profile [${id}] Executed Completely`,
          status: "success",
          execution: result,
        });
      } else if (result && result.status === "FAILED") {
        // Update profile status to FAILED
        await storage.updateProfile(id, { status: "FAILED" });
        await updateProfileStatusInConfig(id, "FAILED");

        res.status(500).json({
          message: "Script execution failed",
          error: result.error,
          execution: result,
        });
      } else {
        // Update profile status to FAILED for unknown execution result
        await storage.updateProfile(id, { status: "FAILED" });
        await updateProfileStatusInConfig(id, "FAILED");

        // Handle case where result is undefined or has unexpected structure
        res.status(500).json({
          message: "Script execution failed",
          error: "Unknown execution result",
          execution: result,
        });
      }
    } catch (error) {
      console.error("Launch profile error:", error);
      // Update profile status to FAILED on error
      try {
        await storage.updateProfile(id, { status: "FAILED" });
        await updateProfileStatusInConfig(id, "FAILED");
      } catch (statusError) {
        console.error("Failed to update profile status:", statusError);
      }
      res.status(500).json({ message: "Failed to launch profile" });
    }
  });

  // Get profile log content
  app.get("/api/profiles/:id/log", (req, res) =>
    getLog(req, res, false),
  );

  // Get profile output folder
  app.get("/api/profiles/:id/output", (req, res) =>
    getOutput(req, res, false),
  );

  // Serve profile output files (images, etc.)
  app.get("/api/profiles/:id/output/:filename", (req, res) =>
    getOutputFile(req, res, false),
  );

  // Stop profile execution
  app.post("/api/profiles/:id/stop", async (req, res) => {
    try {
      const id = parseInt(req.params.id);
      const profile = await storage.getProfile(id);

      if (!profile) {
        return res.status(404).json({ message: "Profile not found" });
      }

      // Update profile status to FAILED when stopped by user
      await storage.updateProfile(id, { status: "FAILED" });
      await updateProfileStatusInConfig(id, "FAILED");

      // Get profile folder for Chrome process termination

      const profileFolder = await profileManager.getProfileFolder(id);

      if (profileFolder) {
        // Terminate Chrome processes using this profile
        const chromeProfile = path.join(profileFolder, "chrome-profile");
        await killChromeProcessesUsingProfile(chromeProfile);
        console.log(`[Profile ${id}] Chrome processes terminated`);

        // Log stop action to script.log
        const logPath = path.join(profileFolder, "script.log");
        const timestamp = new Date().toISOString();
        const stopMessage = `\n=== Script Execution STOPPED ${timestamp} ===\nExecution was manually stopped by user.\nChrome processes terminated.\n=== End Stop Log ===\n`;

        try {
          await fs.promises.appendFile(logPath, stopMessage, "utf8");
          console.log(`[Profile ${id}] Stop action logged to script.log`);
        } catch (logError) {
          console.error(`[Profile ${id}] Failed to log stop action:`, logError);
        }
      }

      res.json({ message: "Profile execution stopped" });
    } catch (error) {
      console.error("Stop profile error:", error);
      res.status(500).json({ message: "Failed to stop profile" });
    }
  });
}