import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { registerTaskRoutes } from "./tasks";
import { registerProfileRoutes } from "./profiles";
import { registerProxyRoutes } from "./proxy";
import { killAllChromeProcesses } from "../services/executions/execution";
import { runningTasks, runningProfiles } from '../services/executions/scriptRunner';

// Store WebSocket connections for real-time logging
export const logClients = new Map<string, Set<WebSocket>>();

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

  // Add WebSocket server for real-time logs
  const wss = new WebSocketServer({ server: server, path: '/ws' });

  wss.on('connection', (ws, req) => {
    console.log('WebSocket client connected for real-time logs');

    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === 'subscribe' && data.profileId) {
          // Subscribe to logs for specific profile
          const profileKey = `profile-${data.profileId}`;
          if (!logClients.has(profileKey)) {
            logClients.set(profileKey, new Set());
          }
          logClients.get(profileKey)!.add(ws);
          
          ws.send(JSON.stringify({
            type: 'subscribed',
            profileId: data.profileId,
            message: `Subscribed to logs for Profile ${data.profileId}`
          }));
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
      }
    });

    ws.on('close', () => {
      // Remove client from all subscriptions
      logClients.forEach((clients, key) => {
        clients.delete(ws);
        if (clients.size === 0) {
          logClients.delete(key);
        }
      });
      console.log('WebSocket client disconnected');
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  return server;
}

// Function to broadcast log messages to subscribed clients
export function broadcastLog(profileId: number, logMessage: string, logType: 'info' | 'error' | 'success' = 'info') {
  const profileKey = `profile-${profileId}`;
  const clients = logClients.get(profileKey);
  
  if (clients && clients.size > 0) {
    const message = JSON.stringify({
      type: 'log',
      profileId,
      message: logMessage,
      logType,
      timestamp: new Date().toISOString()
    });

    clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
      }
    });
  }
}