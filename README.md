# ReciclaYa — Plataforma de Reciclaje y Recolección Comunitaria (Buenaventura / Pacífico)

- `Server/`: API REST y WebSocket con **Node.js, Express y PostgreSQL**.
- `Client/`: aplicación **React Native (Expo) + NativeWind + Mapbox** para ciudadanos, gestores y administradores.

## Puesta en marcha

### 1. Base de datos y servidor
```bash
cd Server
npm install
cp .env.example .env      # completa PGPASSWORD y JWT_SECRET
psql -U reciclaya_user -d reciclaya_db -f db/schema.sql
npm run dev
```
La API queda en `http://localhost:4001` y el WebSocket en `ws://localhost:4001/ws`.

El registro de la app solo crea ciudadanos. Para crear el primer administrador, regístrate y ejecuta:
```sql
UPDATE usuarios SET rol = 'administrador' WHERE correo = 'tu@correo.com';
```

### 2. Aplicación
```bash
cd Client
npm install
npx expo start            # tecla "w" para abrirla en el navegador
```
La app encuentra el servidor en el mismo PC que ejecuta Expo. Para usar otra dirección o activar Mapbox, copia `.env.example` como `.env`.

## Pruebas

Crea una base vacía llamada `reciclaya_test` y un archivo `Server/.env.test` con sus datos de conexión (las pruebas borran su contenido):
```bash
cd Server
npm test
```
