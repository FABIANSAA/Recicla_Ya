let sesionActual = {
  token: null,
  usuarioId: null,
  rol: null,
};

export function establecerSesion(sesion = {}) {
  sesionActual = {
    token: sesion.token || null,
    usuarioId: sesion.usuarioId || null,
    rol: sesion.rol || null,
  };
}

export function limpiarSesion() {
  sesionActual = {
    token: null,
    usuarioId: null,
    rol: null,
  };
}

export function getSesionActual() {
  return sesionActual;
}