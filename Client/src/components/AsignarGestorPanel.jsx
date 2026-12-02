import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { autenticacionApi, solicitudesApi } from '../api/reciclayaApi';

export function AsignarGestorPanel({ solicitud, onActualizado }) {
  const [gestores, setGestores] = useState([]);
  const [gestorSeleccionado, setGestorSeleccionado] = useState(
    solicitud?.gestorId ?? solicitud?.gestor_id ?? null
  );
  const [cargandoGestores, setCargandoGestores] = useState(true);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let activo = true;
    async function cargarGestores() {
      try {
        setCargandoGestores(true);
        const res = await autenticacionApi.listarGestores();
        const lista = res.gestores || res.usuarios || res.items || (Array.isArray(res) ? res : []);
        // Filtra solo gestores activos si el campo viene en el objeto
        const activos = lista.filter((g) => g.activo !== false && g.estado !== 'inactivo');
        if (activo) {
          setGestores(activos);
          if (!gestorSeleccionado && activos.length > 0) {
            setGestorSeleccionado(activos[0].id);
          }
        }
      } catch (err) {
        if (activo) {
          Alert.alert('Error', err.message || 'No se pudieron cargar los gestores');
        }
      } finally {
        if (activo) setCargandoGestores(false);
      }
    }
    cargarGestores();
    return () => {
      activo = false;
    };
  }, []);

  async function handleAsignar() {
    if (!solicitud?.id || !gestorSeleccionado) {
      Alert.alert('Atención', 'Selecciona un gestor antes de asignar.');
      return;
    }

    try {
      setGuardando(true);
      await solicitudesApi.asignarGestor(
        solicitud.id,
        gestorSeleccionado,
        solicitud.rutaId ?? solicitud.ruta_id ?? null
      );
      Alert.alert('Listo', 'La solicitud fue asignada al gestor.');
      if (typeof onActualizado === 'function') {
        await onActualizado();
      }
    } catch (err) {
      Alert.alert('Error al asignar', err.message || 'No se pudo asignar el gestor');
    } finally {
      setGuardando(false);
    }
  }

  if (cargandoGestores) {
    return <ActivityIndicator />;
  }

  return (
    <View style={{ gap: 8, marginTop: 8 }}>
      <Text style={{ fontWeight: '600' }}>Asignar gestor:</Text>

      {gestores.length === 0 ? (
        <Text>No hay gestores activos disponibles.</Text>
      ) : (
        gestores.map((gestor) => {
          const seleccionado = String(gestor.id) === String(gestorSeleccionado);
          return (
            <TouchableOpacity
              key={gestor.id}
              onPress={() => setGestorSeleccionado(gestor.id)}
              style={{
                padding: 10,
                borderRadius: 8,
                borderWidth: 1,
                borderColor: seleccionado ? '#1b5e20' : '#ccc',
                backgroundColor: seleccionado ? '#e8f5e9' : '#fff',
              }}
            >
              <Text style={{ fontWeight: seleccionado ? '700' : '400' }}>
                {gestor.nombre || gestor.name || `Gestor #${gestor.id}`}
                {gestor.zona ? ` — ${gestor.zona}` : ''}
              </Text>
            </TouchableOpacity>
          );
        })
      )}

      <TouchableOpacity
        onPress={handleAsignar}
        disabled={guardando || gestores.length === 0}
        style={{
          padding: 12,
          borderRadius: 8,
          backgroundColor: guardando ? '#9e9e9e' : '#2e7d32',
          alignItems: 'center',
        }}
      >
        <Text style={{ color: '#fff', fontWeight: '700' }}>
          {guardando ? 'Asignando...' : 'Confirmar asignación'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}