const http = require('http');
const app = require('./app');
const config = require('./config/env');
const initWebSocketServer = require('./ws/wsServer');

const server = http.createServer(app);
initWebSocketServer(server);

server.listen(config.port, () => {
  const interval = config.trackingIntervalMs ?? config.wsIntervalMs ?? 5000;
  console.log(`[ReciclaYa Server] API REST y WebSocket activos en http://localhost:${config.port}`);
  console.log(`[ReciclaYa Server] Canal WS en ws://localhost:${config.port}/ws (intervalo ${interval}ms)`);
});

