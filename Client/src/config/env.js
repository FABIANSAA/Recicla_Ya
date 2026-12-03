import Constants from 'expo-constants';

// En un celular, "localhost" es el propio teléfono: se usa la IP del PC que ejecuta Expo
const HOST = Constants.expoConfig?.hostUri?.split(':')[0] || 'localhost';

export const API_URL =
  process.env.EXPO_PUBLIC_API_URL || `http://${HOST}:4001`;

export const WS_URL =
  process.env.EXPO_PUBLIC_WS_URL || `ws://${HOST}:4001/ws`;

export const API_BASE_URL = API_URL;
export const WS_BASE_URL = WS_URL;

export const MAPBOX_TOKEN =
  process.env.EXPO_PUBLIC_MAPBOX_TOKEN || '';

export const ENABLE_DEMO_LOGIN =
  (process.env.EXPO_PUBLIC_ENABLE_DEMO_LOGIN || 'true') === 'true';

export const TRACKING_INTERVAL_MS = 10000;

export const BUENAVENTURA_CENTER = [-77.0797, 3.8801];