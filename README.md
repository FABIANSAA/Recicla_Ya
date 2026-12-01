# ReciclaYa — Plataforma de Reciclaje y Recolección Comunitaria (Buenaventura / Pacífico)

Proyecto estructurado en dos carpetas principales:

- `server/`: Backend en **Node.js + Express + WebSockets (`ws`)** con intervalo de seguimiento cada **10 segundos (`10000 ms`)**, endpoints REST con soporte de idempotencia (`clientRequestId`), historial de estados (`#RCY-XXXX`), rutas asignadas (*Pueblo Nuevo*, *Zona Centro*, *La Playita*), puntos de reciclaje y métricas/reportes.
- `client/`: Aplicación móvil ligera en **React Native (Expo) + NativeWind (Tailwind) + Mapbox SDK (`@rnmapbox/maps`)**, con flujos para **Ciudadano**, **Gestor** y **Administrador**, cola offline básica y rastreo GPS cada 10 segundos.

## Ejecución rápida

### 1. Backend (`server/`)
```bash
cd server
cp .env.example .env
npm install
npm run dev
```
Servidor disponible en `http://localhost:4001` y WebSocket en `ws://localhost:4001/ws`.

### 2. App Móvil (`client/`)
```bash
cd client
cp .env.example .env
npm install
npx expo start
```
