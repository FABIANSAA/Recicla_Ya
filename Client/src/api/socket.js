import { WS_BASE_URL } from '../config/env';
import { getSesionActual } from '../context/sessionStore';

// El servidor cierra con este código si la sesión no es válida: no sirve reconectar
export const SESION_INVALIDA = 4401;

export function abrirSocket() {
  const { token } = getSesionActual();
  return new WebSocket(`${WS_BASE_URL}?token=${encodeURIComponent(token || '')}`);
}
