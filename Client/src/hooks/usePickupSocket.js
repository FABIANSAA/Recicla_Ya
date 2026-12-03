import { useEffect, useRef, useState } from 'react';
import { abrirSocket, SESION_INVALIDA } from '../api/socket';

/**
 * Conexión WebSocket para seguir solicitudes en vivo.
 *
 * usePickupSocket({ pickupId, routeId, onEvent }) -> { connected, lastLocation }
 * (también acepta una función como único argumento, usada como onEvent)
 */
export function usePickupSocket(opciones = {}) {
  const { pickupId, routeId, onEvent } =
    typeof opciones === 'function' ? { onEvent: opciones } : opciones || {};

  const [connected, setConnected] = useState(false);
  const [lastLocation, setLastLocation] = useState(null);

  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;
  const wsRef = useRef(null);

  function suscribir(ws) {
    if (ws?.readyState === WebSocket.OPEN && (pickupId || routeId)) {
      ws.send(JSON.stringify({ type: 'subscribe', payload: { pickupId, routeId } }));
    }
  }

  useEffect(() => {
    let ws;
    let reconectarTimer;
    let activo = true;

    function conectar() {
      ws = abrirSocket();
      wsRef.current = ws;

      ws.onopen = () => {
        if (!activo) return;
        setConnected(true);
        suscribir(ws);
      };
      ws.onmessage = (event) => {
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch (_err) {
          return; // Ignorar mensajes no JSON
        }
        if (msg?.type === 'location:update' && msg.payload) {
          const { lat, lng } = msg.payload;
          if (Number.isFinite(lat) && Number.isFinite(lng)) setLastLocation({ lat, lng });
        }
        onEventRef.current?.(msg);
      };
      ws.onclose = (ev) => {
        if (!activo) return;
        setConnected(false);
        if (ev.code !== SESION_INVALIDA) reconectarTimer = setTimeout(conectar, 3000);
      };
    }

    conectar();
    return () => {
      activo = false;
      clearTimeout(reconectarTimer);
      if (ws) ws.close();
    };
  }, []);

  // Si la ruta se conoce después de cargar el detalle, se re-suscribe
  useEffect(() => {
    suscribir(wsRef.current);
  }, [pickupId, routeId]);

  return { connected, lastLocation };
}
