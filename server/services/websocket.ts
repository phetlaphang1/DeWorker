import { WebSocket } from "ws";

// Store WebSocket connections for real-time logging
export const logClients = new Map<string, Set<WebSocket>>();

// Function to broadcast log messages to subscribed clients
export function broadcastLog(profileId: number, logMessage: string, logType: 'info' | 'error' | 'success' = 'info') {
  // Safety check to ensure logClients is defined
  if (!logClients) {
    console.warn('WebSocket logClients not initialized yet');
    return;
  }
  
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
        console.log(`Sent log message to client for Profile ${profileId}: ${logMessage}`);
      }
    });
  }
}