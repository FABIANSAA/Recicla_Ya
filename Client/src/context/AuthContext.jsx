import React, { createContext, useContext, useState } from 'react';
import { autenticacionApi } from '../api/reciclayaApi';
import {
  establecerSesion,
  limpiarSesion,
  getSesionActual,
} from './sessionStore';

export { getSesionActual };

const AuthContext = createContext(null);

function guardarSesion(usuario, tokenActual = null) {
  const u = usuario?.usuario || usuario?.user || usuario || null;
  if (!u || !u.id) {
    limpiarSesion();
    return null;
  }
  establecerSesion({
    token: tokenActual || u.token || null,
    usuarioId: u.id,
    rol: u.rol || null,
  });
  return u;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);

  async function login({ correo, email, contrasena, password, rolRapido, quickRole }) {
    const res = await autenticacionApi.iniciarSesion({
      correo: correo || email,
      contrasena: contrasena || password,
      rolRapido: rolRapido || quickRole,
    });
    const usuario = guardarSesion(res.usuario || res.user || res, res.token || null);
    setToken(res.token || null);
    setUser(usuario);
    return usuario;
  }

  async function register({
    nombre,
    name,
    correo,
    email,
    contrasena,
    password,
    zona,
    zone,
  }) {
    const res = await autenticacionApi.registrar({
      nombre: nombre || name,
      correo: correo || email,
      contrasena: contrasena || password,
      zona: zona || zone || 'Zona Centro',
    });
    const usuario = guardarSesion(res.usuario || res.user || res, res.token || null);
    if (res.token) {
      setToken(res.token);
    }
    setUser(usuario);
    return usuario;
  }

  function logout() {
    limpiarSesion();
    setUser(null);
    setToken(null);
  }

  function updateZone(nuevaZona) {
    setUser((prev) => {
      if (!prev) return null;
      const actualizado = { ...prev, zona: nuevaZona, zone: nuevaZona };
      guardarSesion(actualizado, token);
      return actualizado;
    });
  }

  async function updateUserProfile({ zona, zone }) {
    const nuevaZona = zona || zone;
    if (!nuevaZona) return;
    updateZone(nuevaZona);
    if (user?.id) {
      try {
        await autenticacionApi.actualizarZona(user.id, nuevaZona);
      } catch (_) {
        // Si falla, el cambio queda solo en esta sesión
      }
    }
  }

  return (
    <AuthContext.Provider
      value={{ user, token, login, register, logout, updateZone, updateUserProfile }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}