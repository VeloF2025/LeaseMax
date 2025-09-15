// 🟢 WORKING: React hook for WebSocket functionality
import { useEffect, useRef, useCallback, useState } from 'react';
import { webSocketService, WebSocketEventMap } from '../services/websocket.service';
import { TypingIndicator, ReadReceipt, PresenceStatus } from '../types/communications';

/**
 * Hook for managing WebSocket connection
 */
export const useWebSocket = (authToken?: string) => {
  const [isConnected, setIsConnected] = useState(false);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [connectionError, setConnectionError] = useState<Event | null>(null);

  useEffect(() => {
    if (authToken) {
      webSocketService.connect(authToken);
    }

    const unsubscribeOpen = webSocketService.on('connection.open', () => {
      setIsConnected(true);
      setIsReconnecting(false);
      setConnectionError(null);
    });

    const unsubscribeClose = webSocketService.on('connection.close', () => {
      setIsConnected(false);
    });

    const unsubscribeError = webSocketService.on('connection.error', (error) => {
      setConnectionError(error);
      setIsConnected(false);
    });

    const unsubscribeReconnect = webSocketService.on('connection.reconnect', () => {
      setIsReconnecting(true);
    });

    return () => {
      unsubscribeOpen();
      unsubscribeClose();
      unsubscribeError();
      unsubscribeReconnect();
      webSocketService.disconnect();
    };
  }, [authToken]);

  const disconnect = useCallback(() => {
    webSocketService.disconnect();
  }, []);

  return {
    isConnected,
    isReconnecting,
    connectionError,
    disconnect,
  };
};

/**
 * Hook for subscribing to WebSocket events
 */
export const useWebSocketEvent = <T extends keyof WebSocketEventMap>(
  event: T,
  callback: WebSocketEventMap[T],
  deps: React.DependencyList = []
) => {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    const unsubscribe = webSocketService.on(event, (...args: any[]) => {
      callbackRef.current(...args);
    });

    return unsubscribe;
  }, deps);
};

/**
 * Hook for real-time messages
 */
export const useRealtimeMessages = (conversationId?: string) => {
  const [newMessages, setNewMessages] = useState<any[]>([]);
  const [updatedMessages, setUpdatedMessages] = useState<any[]>([]);
  const [deletedMessageIds, setDeletedMessageIds] = useState<string[]>([]);

  useWebSocketEvent('message.new', (message) => {
    if (!conversationId || message.conversationId === conversationId) {
      setNewMessages(prev => [message, ...prev]);
    }
  }, [conversationId]);

  useWebSocketEvent('message.updated', (message) => {
    if (!conversationId || message.conversationId === conversationId) {
      setUpdatedMessages(prev => [message, ...prev]);
    }
  }, [conversationId]);

  useWebSocketEvent('message.deleted', (messageId) => {
    setDeletedMessageIds(prev => [messageId, ...prev]);
  }, [conversationId]);

  const clearNewMessages = useCallback(() => {
    setNewMessages([]);
  }, []);

  const clearUpdatedMessages = useCallback(() => {
    setUpdatedMessages([]);
  }, []);

  const clearDeletedMessages = useCallback(() => {
    setDeletedMessageIds([]);
  }, []);

  return {
    newMessages,
    updatedMessages,
    deletedMessageIds,
    clearNewMessages,
    clearUpdatedMessages,
    clearDeletedMessages,
  };
};

/**
 * Hook for typing indicators
 */
export const useTypingIndicators = (conversationId: string) => {
  const [typingUsers, setTypingUsers] = useState<Map<string, TypingIndicator>>(new Map());
  const typingTimeouts = useRef<Map<string, NodeJS.Timeout>>(new Map());

  useWebSocketEvent('typing.start', (data: TypingIndicator) => {
    if (data.conversationId === conversationId && data.userId !== 'current-user') {
      setTypingUsers(prev => new Map(prev.set(data.userId, data)));
      
      // Clear existing timeout
      const existingTimeout = typingTimeouts.current.get(data.userId);
      if (existingTimeout) {
        clearTimeout(existingTimeout);
      }
      
      // Set timeout to automatically clear typing indicator
      const timeout = setTimeout(() => {
        setTypingUsers(prev => {
          const newMap = new Map(prev);
          newMap.delete(data.userId);
          return newMap;
        });
        typingTimeouts.current.delete(data.userId);
      }, 3000);
      
      typingTimeouts.current.set(data.userId, timeout);
    }
  }, [conversationId]);

  useWebSocketEvent('typing.stop', (data: TypingIndicator) => {
    if (data.conversationId === conversationId) {
      setTypingUsers(prev => {
        const newMap = new Map(prev);
        newMap.delete(data.userId);
        return newMap;
      });
      
      const timeout = typingTimeouts.current.get(data.userId);
      if (timeout) {
        clearTimeout(timeout);
        typingTimeouts.current.delete(data.userId);
      }
    }
  }, [conversationId]);

  const sendTypingStart = useCallback((userName: string) => {
    webSocketService.sendTypingStart(conversationId, userName);
  }, [conversationId]);

  const sendTypingStop = useCallback((userName: string) => {
    webSocketService.sendTypingStop(conversationId, userName);
  }, [conversationId]);

  // Clean up timeouts on unmount
  useEffect(() => {
    return () => {
      typingTimeouts.current.forEach(timeout => clearTimeout(timeout));
    };
  }, []);

  return {
    typingUsers: Array.from(typingUsers.values()),
    sendTypingStart,
    sendTypingStop,
  };
};

/**
 * Hook for read receipts
 */
export const useReadReceipts = () => {
  const [readReceipts, setReadReceipts] = useState<ReadReceipt[]>([]);

  useWebSocketEvent('read.receipt', (data: ReadReceipt) => {
    setReadReceipts(prev => [data, ...prev.slice(0, 49)]); // Keep last 50 receipts
  });

  const sendReadReceipt = useCallback((messageId: string, conversationId: string) => {
    webSocketService.sendReadReceipt(messageId, conversationId);
  }, []);

  const clearReadReceipts = useCallback(() => {
    setReadReceipts([]);
  }, []);

  return {
    readReceipts,
    sendReadReceipt,
    clearReadReceipts,
  };
};

/**
 * Hook for presence status
 */
export const usePresence = () => {
  const [presenceMap, setPresenceMap] = useState<Map<string, PresenceStatus>>(new Map());

  useWebSocketEvent('presence.update', (data: PresenceStatus) => {
    setPresenceMap(prev => new Map(prev.set(data.userId, data)));
  });

  const updatePresence = useCallback((status: 'online' | 'away' | 'busy' | 'offline') => {
    webSocketService.updatePresence(status);
  }, []);

  const getUserPresence = useCallback((userId: string): PresenceStatus | undefined => {
    return presenceMap.get(userId);
  }, [presenceMap]);

  return {
    presenceMap,
    updatePresence,
    getUserPresence,
  };
};

/**
 * Hook for real-time notifications
 */
export const useRealtimeNotifications = () => {
  const [newNotifications, setNewNotifications] = useState<any[]>([]);
  const [updatedNotifications, setUpdatedNotifications] = useState<any[]>([]);

  useWebSocketEvent('notification.new', (notification) => {
    setNewNotifications(prev => [notification, ...prev]);
  });

  useWebSocketEvent('notification.updated', (notification) => {
    setUpdatedNotifications(prev => [notification, ...prev]);
  });

  const clearNewNotifications = useCallback(() => {
    setNewNotifications([]);
  }, []);

  const clearUpdatedNotifications = useCallback(() => {
    setUpdatedNotifications([]);
  }, []);

  return {
    newNotifications,
    updatedNotifications,
    clearNewNotifications,
    clearUpdatedNotifications,
  };
};

/**
 * Hook for typing management (handles auto-stop)
 */
export const useTypingManager = (conversationId: string, userName: string) => {
  const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isTypingRef = useRef(false);

  const startTyping = useCallback(() => {
    if (!isTypingRef.current) {
      webSocketService.sendTypingStart(conversationId, userName);
      isTypingRef.current = true;
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Auto-stop typing after 3 seconds of inactivity
    typingTimeoutRef.current = setTimeout(() => {
      if (isTypingRef.current) {
        webSocketService.sendTypingStop(conversationId, userName);
        isTypingRef.current = false;
      }
    }, 3000);
  }, [conversationId, userName]);

  const stopTyping = useCallback(() => {
    if (isTypingRef.current) {
      webSocketService.sendTypingStop(conversationId, userName);
      isTypingRef.current = false;
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
  }, [conversationId, userName]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      if (isTypingRef.current) {
        webSocketService.sendTypingStop(conversationId, userName);
      }
    };
  }, [conversationId, userName]);

  return { startTyping, stopTyping };
};