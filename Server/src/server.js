const http = require('http');
const app = require('./app');
const config = require('./config/env');
const initWebSocketServer = require('./ws/wsServer');

const server = http.createServer(app);
initWebSocketServer(server);

server.listen(config.port, () => {
  console.log(`Servidor ejecutándose en el puerto ${config.port}`);
  console.log(`[ReciclaYa Server] API REST y WebSocket activos en http://localhost:${config.port}`);
  console.log(`[ReciclaYa Server] Canal WS en ws://localhost:${config.port}/ws (intervalo ${config.wsIntervalMs}ms)`);
});

