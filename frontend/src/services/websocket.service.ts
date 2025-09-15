// 🟢 WORKING: WebSocket service for real-time communications
import { WebSocketMessage, TypingIndicator, ReadReceipt, PresenceStatus } from '../types/communications';

type EventCallback = (data: any) => void;

interface WebSocketEventMap {
  'message.new': (message: any) => void;
  'message.updated': (message: any) => void;
  'message.deleted': (messageId: string) => void;
  'conversation.updated': (conversation: any) => void;
  'typing.start': (data: TypingIndicator) => void;
  'typing.stop': (data: TypingIndicator) => void;
  'read.receipt': (data: ReadReceipt) => void;
  'presence.update': (data: PresenceStatus) => void;
  'notification.new': (notification: any) => void;
  'notification.updated': (notification: any) => void;
  'connection.open': () => void;
  'connection.close': () => void;
  'connection.error': (error: Event) => void;
  'connection.reconnect': () => void;
}

class WebSocketService {
  private ws: WebSocket | null = null;
  private url: string;
  private token: string | null = null;
  private listeners: Map<keyof WebSocketEventMap, Set<EventCallback>> = new Map();
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectInterval = 1000;
  private isReconnecting = false;
  private pingInterval: NodeJS.Timeout | null = null;
  private pingTimeout: NodeJS.Timeout | null = null;
  private heartbeatInterval = 30000; // 30 seconds

  constructor() {
    // Use WebSocket URL based on current protocol
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const host = process.env.NODE_ENV === 'development' 
      ? 'localhost:8000' 
      : window.location.host;
    this.url = `${protocol}//${host}/ws/communications/`;
  }

  /**
   * Connect to WebSocket server
   */
  connect(authToken: string): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      return;
    }

    this.token = authToken;
    
    try {
      this.ws = new WebSocket(`${this.url}?token=${authToken}`);
      this.setupEventHandlers();
    } catch (error) {
      console.error('Failed to connect to WebSocket:', error);
      this.emit('connection.error', error);
    }
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    this.clearHeartbeat();
    
    if (this.ws) {
      this.ws.close(1000, 'Client disconnected');
      this.ws = null;
    }
    
    this.isReconnecting = false;
    this.reconnectAttempts = 0;
  }

  /**
   * Check if WebSocket is connected
   */
  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }

  /**
   * Send a message through WebSocket
   */
  send(type: string, data: any): void {
    if (!this.isConnected()) {
      console.warn('WebSocket not connected. Message not sent:', { type, data });
      return;
    }

    const message: WebSocketMessage = {
      type: type as any,
      data,
      timestamp: new Date().toISOString(),
    };

    try {
      this.ws!.send(JSON.stringify(message));
    } catch (error) {
      console.error('Failed to send WebSocket message:', error);
    }
  }

  /**
   * Send typing indicator
   */
  sendTypingStart(conversationId: string, userName: string): void {
    this.send('typing', {
      conversationId,
      userId: 'current-user', // This should come from auth context
      userName,
      isTyping: true,
    });
  }

  /**
   * Send typing stopped indicator
   */
  sendTypingStop(conversationId: string, userName: string): void {
    this.send('typing', {
      conversationId,
      userId: 'current-user', // This should come from auth context
      userName,
      isTyping: false,
    });
  }

  /**
   * Send read receipt
   */
  sendReadReceipt(messageId: string, conversationId: string): void {
    this.send('read_receipt', {
      messageId,
      conversationId,
      userId: 'current-user', // This should come from auth context
      readAt: new Date().toISOString(),
    });
  }

  /**
   * Update presence status
   */
  updatePresence(status: 'online' | 'away' | 'busy' | 'offline'): void {
    this.send('presence', {
      userId: 'current-user', // This should come from auth context
      status,
      lastSeen: new Date().toISOString(),
    });
  }

  /**
   * Subscribe to events
   */
  on<T extends keyof WebSocketEventMap>(
    event: T, 
    callback: WebSocketEventMap[T]
  ): () => void {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    
    this.listeners.get(event)!.add(callback as EventCallback);
    
    // Return unsubscribe function
    return () => {
      this.listeners.get(event)?.delete(callback as EventCallback);
    };
  }

  /**
   * Emit event to listeners
   */
  private emit<T extends keyof WebSocketEventMap>(
    event: T,
    ...args: Parameters<WebSocketEventMap[T]>
  ): void {
    const callbacks = this.listeners.get(event);
    if (callbacks) {
      callbacks.forEach(callback => {
        try {
          callback(...args);
        } catch (error) {
          console.error(`Error in WebSocket event handler for ${event}:`, error);
        }
      });
    }
  }

  /**
   * Setup WebSocket event handlers
   */
  private setupEventHandlers(): void {
    if (!this.ws) return;

    this.ws.onopen = () => {
      console.log('WebSocket connected');
      this.reconnectAttempts = 0;
      this.isReconnecting = false;
      this.startHeartbeat();
      this.emit('connection.open');
    };

    this.ws.onclose = (event) => {
      console.log('WebSocket disconnected:', event.code, event.reason);
      this.clearHeartbeat();
      this.emit('connection.close');
      
      // Attempt to reconnect unless it was a clean disconnect
      if (event.code !== 1000 && !this.isReconnecting) {
        this.attemptReconnect();
      }
    };

    this.ws.onerror = (error) => {
      console.error('WebSocket error:', error);
      this.emit('connection.error', error);
    };

    this.ws.onmessage = (event) => {
      try {
        const message: WebSocketMessage = JSON.parse(event.data);
        this.handleMessage(message);
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };
  }

  /**
   * Handle incoming WebSocket messages
   */
  private handleMessage(message: WebSocketMessage): void {
    switch (message.type) {
      case 'message':
        if (message.data.action === 'new') {
          this.emit('message.new', message.data.message);
        } else if (message.data.action === 'updated') {
          this.emit('message.updated', message.data.message);
        } else if (message.data.action === 'deleted') {
          this.emit('message.deleted', message.data.messageId);
        }
        break;

      case 'typing':
        const typingData = message.data as TypingIndicator;
        if (typingData.isTyping) {
          this.emit('typing.start', typingData);
        } else {
          this.emit('typing.stop', typingData);
        }
        break;

      case 'read_receipt':
        this.emit('read_receipt', message.data as ReadReceipt);
        break;

      case 'presence':
        this.emit('presence.update', message.data as PresenceStatus);
        break;

      case 'notification':
        if (message.data.action === 'new') {
          this.emit('notification.new', message.data.notification);
        } else if (message.data.action === 'updated') {
          this.emit('notification.updated', message.data.notification);
        }
        break;

      default:
        console.warn('Unknown WebSocket message type:', message.type);
    }
  }

  /**
   * Attempt to reconnect to WebSocket
   */
  private attemptReconnect(): void {
    if (this.isReconnecting || this.reconnectAttempts >= this.maxReconnectAttempts) {
      return;
    }

    this.isReconnecting = true;
    this.reconnectAttempts++;

    console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

    setTimeout(() => {
      if (this.token) {
        this.connect(this.token);
        this.emit('connection.reconnect');
      }
    }, this.reconnectInterval * Math.pow(2, this.reconnectAttempts - 1)); // Exponential backoff
  }

  /**
   * Start heartbeat to keep connection alive
   */
  private startHeartbeat(): void {
    this.pingInterval = setInterval(() => {
      if (this.isConnected()) {
        this.send('ping', {});
        
        // Set timeout for pong response
        this.pingTimeout = setTimeout(() => {
          console.warn('WebSocket ping timeout');
          this.ws?.close();
        }, 5000);
      }
    }, this.heartbeatInterval);
  }

  /**
   * Clear heartbeat timers
   */
  private clearHeartbeat(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
    
    if (this.pingTimeout) {
      clearTimeout(this.pingTimeout);
      this.pingTimeout = null;
    }
  }
}

// Create singleton instance
export const webSocketService = new WebSocketService();

// Export types for use in components
export type { WebSocketEventMap };