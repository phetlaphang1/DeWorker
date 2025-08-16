import type { Express } from "express";
import { killAllChromeProcesses } from "../executions/execution";
import { getRunningProfileCount, getRunningTaskCount } from '../middlewares/scriptManager';

export function registerSettingsRoutes(app: Express): void {
  // Add Chrome process termination endpoint
  app.post("/api/terminate-chrome", async (req, res) => {
    try {
      
      const result = await killAllChromeProcesses();
      res.json(result);
    } catch (error: any) {
      console.error("Error terminating Chrome processes:", error);
      res.status(500).json({ 
        error: "Failed to terminate Chrome processes",
        details: error.message 
      });
    }
  });

  // Add execution status endpoint
  app.get('/api/execution-status', async (req, res) => {
    try {
      const runningTasks = await getRunningTaskCount();
      const runningProfiles = await getRunningProfileCount();
      res.json({
        runningTasks,
        runningProfiles
      });
    } catch (error) {
      console.error('Error getting execution status:', error);
      res.status(500).json({
        error: 'Failed to get execution status'
      });
    }
  });
}