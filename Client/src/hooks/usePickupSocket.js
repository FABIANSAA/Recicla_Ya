import { useEffect, useRef } from 'react';
import { WS_BASE_URL } from '../config/env';

export function usePickupSocket(onMessage) {
  const callbackRef = useRef(onMessage);
  callbackRef.current = onMessage;

  useEffect(() => {
    let ws;
    let reconectarTimer;

    function conectar() {
      ws = new WebSocket(WS_BASE_URL);
      ws.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          callbackRef.current?.(parsed);
        } catch (_err) {
          // Ignorar mensajes no JSON
        }
      };
      ws.onclose = () => {
        reconectarTimer = setTimeout(conectar, 3000);
      };
    }

    conectar();
    return () => {
      clearTimeout(reconectarTimer);
      if (ws) ws.close();
    };
  }, []);
}