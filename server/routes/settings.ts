import type { Express } from "express";
import { killAllChromeProcesses } from "../services/executions/execution";
import { runningTasks, runningProfiles } from '../services/executions/scriptRunner';

let browserType: "puppeteer" | "playwright" = "puppeteer"; 
export function getBrowserType() {return browserType};
export function setBrowserType(value: "puppeteer" | "playwright") {browserType = value};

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
  app.get('/api/execution-status', (req, res) => {
    res.json({
      runningTasks,
      runningProfiles
    });
  });
}