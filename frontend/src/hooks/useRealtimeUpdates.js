import { useEffect, useRef } from 'react';

const getWebSocketUrl = () => {
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';
  const wsBase = apiUrl.replace(/^http/, 'ws').replace(/\/$/, '');
  return `${wsBase}/ws`;
};

/**
 * Subscribe to real-time backend prescription events over WebSocket.
 * Authenticates via the first frame so access tokens are never sent in URL query strings.
 */
const useRealtimeUpdates = (onEvent) => {
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  useEffect(() => {
    const token = sessionStorage.getItem('access_token');
    if (!token) return;

    let socket = null;
    let reconnectTimer = null;
    let isMounted = true;

    const connect = () => {
      if (!isMounted) return;
      socket = new WebSocket(getWebSocketUrl());

      socket.onopen = () => {
        if (socket?.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: 'auth', token }));
        }
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          onEventRef.current?.(data);
        } catch {
          // Ignore malformed payloads
        }
      };

      socket.onclose = () => {
        if (!isMounted) return;
        reconnectTimer = setTimeout(connect, 2000);
      };

      socket.onerror = () => {
        socket?.close();
      };
    };

    connect();

    return () => {
      isMounted = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (socket) socket.close();
    };
  }, []);
};

export default useRealtimeUpdates;
