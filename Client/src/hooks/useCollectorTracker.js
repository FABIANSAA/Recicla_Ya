import { useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';
import { TRACKING_INTERVAL_MS } from '../config/env';
import { abrirSocket, SESION_INVALIDA } from '../api/socket';

export function useCollectorTracker({ enabled, routeId, activePickupId, onAck }) {
  const [isTracking, setIsTracking] = useState(false);
  const [lastSentAt, setLastSentAt] = useState(null);
  const [lastCoords, setLastCoords] = useState(null);
  const [locationError, setLocationError] = useState(null);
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

      let lat;
      let lng;

      // Sin ubicación real no se envía nada: el ciudadano vería un recorrido falso
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== 'granted') {
          if (isMounted) setLocationError('Activa el permiso de ubicación para compartir tu recorrido.');
          return;
        }
        const pos = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        lat = pos.coords.latitude;
        lng = pos.coords.longitude;
      } catch (_) {
        if (isMounted) setLocationError('No se pudo obtener tu ubicación.');
        return;
      }
      if (!isMounted || ws.readyState !== WebSocket.OPEN) return;
      setLocationError(null);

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
      const ws = abrirSocket();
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

      ws.onclose = (ev) => {
        if (!isMounted) return;
        setIsTracking(false);
        clearInterval(intervalId);
        if (ev.code !== SESION_INVALIDA) reconnectId = setTimeout(startSocket, 5000);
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

  return { isTracking, lastSentAt, lastCoords, locationError };
}
