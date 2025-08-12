import type { Express } from "express";
import { createServer, type Server } from "http";
import { registerTaskRoutes } from "./tasks";
import { registerProfileRoutes } from "./profiles";
import { registerProxyRoutes } from "./proxy";
import { killAllChromeProcesses } from "../services/executions/execution";
import { runningTasks, runningProfiles } from '../services/executions/scriptRunner';

export async function registerRoutes(app: Express): Promise<Server> {
  // Register modular routes
  registerTaskRoutes(app);
  registerProfileRoutes(app);
  registerProxyRoutes(app);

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

  const server = createServer(app);

  return server;
}

// Re-export broadcastLog from the websocket module for backward compatibility
export { broadcastLog } from '../services/websocket';