export const API_URL = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:4001';
export const WS_URL = process.env.EXPO_PUBLIC_WS_URL || 'ws://localhost:4001/ws';
export const MAPBOX_TOKEN = process.env.EXPO_PUBLIC_MAPBOX_TOKEN || '';
export const ENABLE_DEMO_LOGIN = (process.env.EXPO_PUBLIC_ENABLE_DEMO_LOGIN || 'true') === 'true';
export const TRACKING_INTERVAL_MS = 10000;
export const BUENAVENTURA_CENTER = [-77.0797, 3.8801];
const HOST_LOCAL = '192.168.0.8';
export const API_BASE_URL = `http://${HOST_LOCAL}:4001`;
export const WS_BASE_URL = `ws://${HOST_LOCAL}:4001/ws`;