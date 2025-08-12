import { WebSocket, WebSocketServer } from "ws";
import { WEB_SOCKET_PORT } from "@shared/socket";

// Store WebSocket connections for real-time logging
export const logClients = new Map<string, Set<WebSocket>>();

// Store the original console.log to avoid recursion
const originalConsoleLog = console.log;

// Function to broadcast log messages to subscribed clients
export function broadcastLog(profileId: number, logMessage: string, logType: 'info' | 'error' | 'success' = 'info') {
  // Safety check to ensure logClients is defined
  if (!logClients) {
    originalConsoleLog('[WebSocket] logClients not initialized yet');
    return;
  }
  
  const profileKey = `profile-${profileId}`;
  const clients = logClients.get(profileKey);
  
  // Commented out verbose logging - uncomment for debugging
  // originalConsoleLog(`[WebSocket] Broadcasting to profile ${profileId}, clients: ${clients ? clients.size : 0}`);
  
  if (clients && clients.size > 0) {
    const message = JSON.stringify({
      type: 'log',
      profileId,
      message: logMessage,
      logType,
      timestamp: new Date().toISOString()
    });

    let sentCount = 0;
    clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        client.send(message);
        sentCount++;
      }
    });
    
    // Only log if there's an issue or for debugging
    if (sentCount === 0) {
      originalConsoleLog(`[WebSocket] Warning: No active clients for Profile ${profileId}`);
    }
  }
}

// WebSocket server instance
let wss: WebSocketServer | null = null;

// Initialize WebSocket server
export function initializeWebSocketServer() {
  if (wss) {
    console.log('WebSocket server already initialized');
    return wss;
  }

  // Create WebSocket server for real-time logs
  wss = new WebSocketServer({ port: WEB_SOCKET_PORT});
  console.log(`WebSocket server started on port ${WEB_SOCKET_PORT}`);

  // Send current date to all connected clients every 5000ms
  setInterval(() => {
    if (!wss) return;
    
    const dateMessage = new Date().toString();
    let sentCount = 0;
    
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        // client.send(dateMessage);
        sentCount++;
      }
    });
    
    if (sentCount > 0) {
      console.log(`Sent date to ${sentCount} clients: ${dateMessage}`);
    }
  }, 5000);

  wss.on('connection', (ws, req) => {
    console.log('WebSocket client connected for real-time logs');

    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());
        // Commented out verbose logging - uncomment for debugging
        // console.log(`[WebSocket] Received message:`, data);
        
        if (data.type === 'subscribe' && data.profileId) {
          // Subscribe to logs for specific profile
          const profileKey = `profile-${data.profileId}`;
          if (!logClients.has(profileKey)) {
            logClients.set(profileKey, new Set());
          }
          logClients.get(profileKey)!.add(ws);
          
          console.log(`[WebSocket] Client subscribed to profile ${data.profileId}`);
          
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
          console.log(`WebSocket client with key ${key} disconnected`);
        }
      });
      
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  return wss;
}


