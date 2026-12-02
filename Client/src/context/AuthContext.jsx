import React, { createContext, useContext, useState } from 'react';
import { autenticacionApi } from '../api/reciclayaApi';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);

  async function login({ correo, email, contrasena, password, rolRapido, quickRole }) {
    const res = await autenticacionApi.iniciarSesion({
      correo: correo || email,
      contrasena: contrasena || password,
      rolRapido: rolRapido || quickRole,
    });
    setToken(res.token);
    setUser(res.usuario);
    return res.usuario;
  }

  async function register({ nombre, name, correo, email, contrasena, password, zona, zone }) {
  const res = await autenticacionApi.registrar({
    nombre: nombre || name,
    correo: correo || email,
    contrasena: contrasena || password,
    zona: zona || zone || 'Zona Centro',
  });
  const usuario = res.usuario || res.user || res;
  setUser(usuario);
  return usuario;
}

  function logout() {
    setUser(null);
    setToken(null);
  }

  function updateZone(nuevaZona) {
    setUser((prev) => (prev ? { ...prev, zona: nuevaZona, zone: nuevaZona } : null));
  }

  // Cambia la zona en pantalla y la guarda en el servidor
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