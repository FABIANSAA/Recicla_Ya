// Requiere una base vacía terminada en "_test", configurada en Server/.env.test
process.env.NODE_ENV = 'test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { WebSocket } = require('ws');
const config = require('../src/config/env');

if (!config.pg.database.endsWith('_test')) {
  throw new Error('Las pruebas borran datos: usa una base cuyo nombre termine en "_test".');
}

const { pool } = require('../src/db/pool');
const app = require('../src/app');
const initWebSocketServer = require('../src/ws/wsServer');

const server = http.createServer(app);
const tokens = {};
const ids = {};
let base;

async function pedir(metodo, ruta, { como, body } = {}) {
  const res = await fetch(base + ruta, {
    method: metodo,
    headers: {
      'Content-Type': 'application/json',
      ...(como ? { Authorization: `Bearer ${tokens[como]}` } : {}),
    },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, datos: await res.json() };
}

const entrar = (correo, contrasena) =>
  pedir('POST', '/api/autenticacion/iniciar-sesion', { body: { correo, contrasena } });

const nuevaSolicitud = async (como = 'ana') =>
  (
    await pedir('POST', '/api/solicitudes', {
      como,
      body: { tipoResiduo: 'organico', direccion: 'Calle 1', zona: 'La Playita' },
    })
  ).datos;

function abrirWs(como) {
  const ws = new WebSocket(`${base.replace('http', 'ws')}/ws?token=${tokens[como] || ''}`);
  ws.mensajes = [];
  ws.on('message', (m) => ws.mensajes.push(JSON.parse(m)));
  ws.esperar = async (tipo) => {
    for (let i = 0; i < 100; i++) {
      const m = ws.mensajes.find((x) => x.type === tipo);
      if (m) return m;
      await new Promise((r) => setTimeout(r, 20));
    }
    throw new Error(`No llegó ${tipo}`);
  };
  return ws;
}

before(async () => {
  await pool.query(fs.readFileSync(path.join(__dirname, '../db/schema.sql'), 'utf8'));
  await pool.query('TRUNCATE usuarios, centros_reciclaje, rutas_recoleccion, solicitudes_recoleccion CASCADE');
  initWebSocketServer(server);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}`;

  // Contraseñas en texto plano, como las cuentas antiguas
  for (const [nombre, rol] of [
    ['ana', 'ciudadano'],
    ['beto', 'ciudadano'],
    ['gina', 'gestor'],
    ['hugo', 'gestor'],
    ['admin', 'administrador'],
  ]) {
    await pool.query('INSERT INTO usuarios (nombre, correo, contrasena, rol) VALUES ($1, $2, $3, $4)', [
      nombre,
      `${nombre}@test.co`,
      'clave123',
      rol,
    ]);
    const { datos } = await entrar(`${nombre}@test.co`, 'clave123');
    tokens[nombre] = datos.token;
    ids[nombre] = datos.usuario.id;
  }
});

after(async () => {
  server.closeAllConnections();
  server.close();
  await pool.end();
});

test('el login exige la contraseña correcta', async () => {
  assert.equal((await entrar('ana@test.co')).status, 400);
  assert.equal((await entrar('ana@test.co', 'mala')).status, 401);
  assert.equal((await entrar('ana@test.co', 'clave123')).status, 200);
});

test('una contraseña antigua queda cifrada al iniciar sesión', async () => {
  const { rows } = await pool.query('SELECT contrasena FROM usuarios');
  assert.ok(rows.every((r) => r.contrasena.startsWith('scrypt$')));
});

test('el acceso rápido está desactivado por defecto', async () => {
  const r = await pedir('POST', '/api/autenticacion/iniciar-sesion', { body: { rolRapido: 'admin' } });
  assert.equal(r.status, 403);
});

test('el registro público siempre crea ciudadanos', async () => {
  const r = await pedir('POST', '/api/autenticacion/registro', {
    body: { nombre: 'X', correo: 'x@test.co', contrasena: 'clave123', rol: 'administrador' },
  });
  assert.equal(r.status, 201);
  assert.equal(r.datos.usuario.rol, 'ciudadano');
  assert.ok(r.datos.token);
});

test('la API rechaza peticiones sin sesión o sin el rol necesario', async () => {
  assert.equal((await pedir('GET', '/api/solicitudes')).status, 401);
  assert.equal((await pedir('GET', '/api/autenticacion/gestores')).status, 401);
  assert.equal((await pedir('POST', '/api/centros', { como: 'ana', body: {} })).status, 403);
  const zona = { body: { zona: 'La Playita' } };
  assert.equal((await pedir('PATCH', `/api/usuarios/${ids.beto}/zona`, { como: 'ana', ...zona })).status, 403);
  assert.equal((await pedir('PATCH', `/api/usuarios/${ids.ana}/zona`, { como: 'ana', ...zona })).status, 200);
});

test('flujo completo: crear, asignar, atender', async () => {
  const s = await nuevaSolicitud();
  const url = `/api/solicitudes/${s.id}`;
  assert.equal((await pedir('GET', url, { como: 'beto' })).status, 404);
  assert.equal((await pedir('GET', url, { como: 'gina' })).status, 404);

  const asignar = { body: { gestorId: ids.gina } };
  assert.equal((await pedir('PATCH', `${url}/asignar`, { como: 'gina', ...asignar })).status, 403);
  assert.equal((await pedir('PATCH', `${url}/asignar`, { como: 'admin', ...asignar })).status, 200);

  const lista = async (como) => (await pedir('GET', '/api/solicitudes', { como })).datos.items.map((i) => i.id);
  assert.ok((await lista('gina')).includes(s.id));
  assert.ok(!(await lista('hugo')).includes(s.id));
  assert.ok(!(await lista('beto')).includes(s.id));

  const pasar = (como, estado) => pedir('PATCH', `${url}/estado`, { como, body: { estado } });
  assert.equal((await pasar('hugo', 'en_proceso')).status, 403);
  assert.equal((await pasar('ana', 'en_proceso')).status, 403);
  assert.equal((await pasar('gina', 'en_proceso')).status, 200);
  assert.equal((await pasar('gina', 'atendida')).status, 200);
  assert.equal((await pasar('gina', 'pendiente')).status, 409);
});

test('cancelar exige un motivo y lo guarda', async () => {
  const s = await nuevaSolicitud();
  const cancelar = (motivo) =>
    pedir('PATCH', `/api/solicitudes/${s.id}/estado`, { como: 'admin', body: { estado: 'cancelada', motivo } });
  assert.equal((await cancelar()).status, 400);
  const r = await cancelar('Dirección errada');
  assert.equal(r.status, 200);
  assert.match(r.datos.observaciones, /Dirección errada/);
});

test('WebSocket: solo el gestor asignado comparte ubicación y solo el dueño la recibe', async () => {
  const s = await nuevaSolicitud();
  const url = `/api/solicitudes/${s.id}`;
  await pedir('PATCH', `${url}/asignar`, { como: 'admin', body: { gestorId: ids.gina } });

  const codigo = await new Promise((r) => abrirWs('nadie').on('close', r));
  assert.equal(codigo, 4401);

  const [ana, beto, gina, hugo] = ['ana', 'beto', 'gina', 'hugo'].map(abrirWs);
  await Promise.all([ana, beto, gina, hugo].map((w) => w.esperar('ws:connected')));
  for (const w of [ana, beto]) {
    w.send(JSON.stringify({ type: 'subscribe', payload: { pickupId: s.id } }));
    await w.esperar('ws:subscribed');
  }

  await pedir('PATCH', `${url}/estado`, { como: 'gina', body: { estado: 'en_proceso' } });
  await ana.esperar('pickup:status_changed');

  const ubicacion = JSON.stringify({ type: 'location:update', payload: { pickupId: s.id, lat: 3.9, lng: -77 } });
  hugo.send(ubicacion);
  await hugo.esperar('ws:error');
  assert.ok(!ana.mensajes.some((m) => m.type === 'location:update'));

  gina.send(ubicacion);
  await gina.esperar('location:ack');
  assert.equal((await ana.esperar('location:update')).payload.lat, 3.9);
  assert.ok(!beto.mensajes.some((m) => ['location:update', 'pickup:status_changed'].includes(m.type)));
  [ana, beto, gina, hugo].forEach((w) => w.close());
});
