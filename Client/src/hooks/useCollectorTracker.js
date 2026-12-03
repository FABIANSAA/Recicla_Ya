import { useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';
import { TRACKING_INTERVAL_MS, WS_BASE_URL } from '../config/env';

export function useCollectorTracker({ enabled, routeId, activePickupId, onAck }) {
  const [isTracking, setIsTracking] = useState(false);
  const [lastSentAt, setLastSentAt] = useState(null);
  const [lastCoords, setLastCoords] = useState(null);
  const socketRef = useRef(null);

  useEffect(() => {
    // Hace falta una ruta o una solicitud activa a quien reportar la ubicación
    if (!enabled || (!routeId && !activePickupId)) {
      setIsTracking(false);
      if (socketRef.current) {
        socketRef.current.close();
        socketRef.current = null;
      }
      return;
    }

    let isMounted = true;
    let intervalId = null;
    let reconnectId = null;

    const sendTick = async (ws) => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;

      let lat = 3.8822;
      let lng = -77.0745;

      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
        }
      } catch (_) {
        lat = 3.8815 + (Math.random() - 0.5) * 0.004;
        lng = -77.0785 + (Math.random() - 0.5) * 0.004;
      }

      const sentAt = new Date().toISOString();
      const payload = {
        routeId,
        pickupId: activePickupId || null,
        lat,
        lng,
        sentAt,
      };

      ws.send(JSON.stringify({ type: 'location:update', payload }));
      if (isMounted) {
        setLastSentAt(sentAt);
        setLastCoords({ lat, lng });
      }
    };

    const startSocket = () => {
      const ws = new WebSocket(WS_BASE_URL);
      socketRef.current = ws;

      ws.onopen = () => {
        if (!isMounted) return;
        setIsTracking(true);
        sendTick(ws);
        intervalId = setInterval(() => sendTick(ws), TRACKING_INTERVAL_MS);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'location:ack' && onAck) onAck(msg.payload);
        } catch (_) {}
      };

      ws.onclose = () => {
        if (!isMounted) return;
        setIsTracking(false);
        clearInterval(intervalId);
        reconnectId = setTimeout(startSocket, 5000);
      };
    };

    startSocket();

    return () => {
      isMounted = false;
      setIsTracking(false);
      clearInterval(intervalId);
      clearTimeout(reconnectId);
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, [enabled, routeId, activePickupId]);

  return { isTracking, lastSentAt, lastCoords };
}
