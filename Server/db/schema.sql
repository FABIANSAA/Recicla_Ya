-- Esquema de ReciclaYa. Uso: psql -U reciclaya_user -d reciclaya_db -f db/schema.sql

CREATE TABLE IF NOT EXISTS usuarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre varchar(120) NOT NULL,
  correo varchar(150) NOT NULL UNIQUE,
  contrasena varchar(255) NOT NULL,
  rol varchar(20) NOT NULL CHECK (rol IN ('ciudadano', 'gestor', 'administrador')),
  zona varchar(80) DEFAULT 'Zona Centro',
  placa_vehiculo varchar(20),
  creado_en timestamp DEFAULT now(),
  activo boolean NOT NULL DEFAULT true,
  permisos jsonb NOT NULL DEFAULT '[]'
);

CREATE TABLE IF NOT EXISTS centros_reciclaje (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre varchar(150) NOT NULL,
  direccion varchar(255) NOT NULL,
  zona varchar(80) NOT NULL,
  horario varchar(120) NOT NULL,
  residuos_aceptados text[] NOT NULL DEFAULT ARRAY['reciclable', 'organico'],
  latitud double precision NOT NULL,
  longitud double precision NOT NULL,
  activo boolean DEFAULT true,
  creado_en timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rutas_recoleccion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre varchar(120) NOT NULL,
  zona varchar(80) NOT NULL,
  gestor_id uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  codigo_vehiculo varchar(40) NOT NULL,
  estado varchar(20) NOT NULL DEFAULT 'programada' CHECK (estado IN ('programada', 'activa', 'completada')),
  paradas jsonb NOT NULL DEFAULT '[]',
  latitud_actual double precision,
  longitud_actual double precision,
  actualizado_en timestamp DEFAULT now()
);

CREATE TABLE IF NOT EXISTS solicitudes_recoleccion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  codigo varchar(20) NOT NULL UNIQUE,
  ciudadano_id uuid REFERENCES usuarios(id) ON DELETE CASCADE,
  ruta_id uuid REFERENCES rutas_recoleccion(id) ON DELETE SET NULL,
  gestor_id uuid REFERENCES usuarios(id) ON DELETE SET NULL,
  tipo_residuo varchar(30) NOT NULL CHECK (tipo_residuo IN ('reciclable', 'organico', 'no_aprovechable')),
  zona varchar(80) NOT NULL,
  direccion varchar(255) NOT NULL,
  referencia text,
  fecha_preferida varchar(30) NOT NULL,
  franja_horaria varchar(80) NOT NULL,
  observaciones text,
  estado varchar(20) NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'en_proceso', 'atendida', 'cancelada')),
  latitud double precision DEFAULT 3.8801,
  longitud double precision DEFAULT -77.0312,
  latitud_vivo double precision,
  longitud_vivo double precision,
  creado_en timestamp DEFAULT now(),
  actualizado_en timestamp DEFAULT now()
);
