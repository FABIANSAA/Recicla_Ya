import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import { autenticacionApi, solicitudesApi } from '../api/reciclayaApi';
import { mostrarAlerta } from '../utils/alerta';

function obtenerGestorActualId(solicitud) {
  return (
    solicitud?.gestorId ??
    solicitud?.gestor_id ??
    solicitud?.managerId ??
    solicitud?.usuarioGestorId ??
    solicitud?.asignadoA ??
    solicitud?.gestor?.id ??
    null
  );
}

export function AsignarGestorPanel({ solicitud, onActualizado }) {
  const gestorActualId = obtenerGestorActualId(solicitud);

  const [gestores, setGestores] = useState([]);
  const [gestorSeleccionado, setGestorSeleccionado] = useState(gestorActualId);
  const [cargandoGestores, setCargandoGestores] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    if (gestorActualId) {
      setGestorSeleccionado(gestorActualId);
    }
  }, [solicitud?.id, gestorActualId]);

  useEffect(() => {
    let activo = true;

    async function cargarGestores() {
      try {
        setCargandoGestores(true);
        const res = await autenticacionApi.listarGestores();
        const lista =
          res?.gestores || res?.usuarios || res?.items || (Array.isArray(res) ? res : []);
        const activos = lista.filter((g) => g.activo !== false && g.estado !== 'inactivo');

        if (!activo) return;
        setGestores(activos);

        if (gestorActualId) {
          setGestorSeleccionado(gestorActualId);
        } else if (activos.length > 0) {
          setGestorSeleccionado((prev) => prev ?? activos[0].id);
        }
      } catch (err) {
        if (!activo) return;
        const msg = err?.message || 'No se pudieron cargar los gestores';
        setFeedback({ tipo: 'error', texto: msg });
      } finally {
        if (activo) setCargandoGestores(false);
      }
    }

    cargarGestores();
    return () => {
      activo = false;
    };
  }, [solicitud?.id, gestorActualId]);

  async function handleAsignar() {
    setFeedback(null);

    if (!solicitud?.id) {
      const msg = 'No se encontró el ID de la solicitud.';
      setFeedback({ tipo: 'error', texto: msg });
      mostrarAlerta('Atención', msg);
      return;
    }

    if (!gestorSeleccionado) {
      const msg = 'Selecciona un gestor antes de asignar.';
      setFeedback({ tipo: 'error', texto: msg });
      mostrarAlerta('Atención', msg);
      return;
    }

    try {
      setGuardando(true);
      // Ruta null: el servidor toma la ruta activa del gestor elegido
      // (si se enviara la ruta anterior, al reasignar quedaría la ruta del gestor viejo)
      await solicitudesApi.asignarRuta(solicitud.id, null, gestorSeleccionado);

      const okMsg = 'La solicitud fue asignada al gestor correctamente.';
      setFeedback({ tipo: 'ok', texto: okMsg });
      mostrarAlerta('Listo', okMsg);

      if (typeof onActualizado === 'function') {
        await onActualizado();
      }
    } catch (err) {
      const errMsg = err?.message || 'No se pudo asignar el gestor';
      setFeedback({ tipo: 'error', texto: errMsg });
      mostrarAlerta('Error al asignar', errMsg);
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
          const esAsignadoActual =
            gestorActualId != null && String(gestor.id) === String(gestorActualId);

          return (
            <TouchableOpacity
              key={gestor.id}
              onPress={() => {
                setGestorSeleccionado(gestor.id);
                setFeedback(null);
              }}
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
                {esAsignadoActual ? ' (Asignado)' : ''}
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
          backgroundColor: guardando || gestores.length === 0 ? '#9e9e9e' : '#2e7d32',
          alignItems: 'center',
        }}
      >
        <Text style={{ color: '#fff', fontWeight: '700' }}>
          {guardando ? 'Asignando...' : 'Confirmar asignación'}
        </Text>
      </TouchableOpacity>

      {feedback && (
        <View
          style={{
            padding: 10,
            borderRadius: 8,
            backgroundColor: feedback.tipo === 'ok' ? '#e8f5e9' : '#ffebee',
            borderWidth: 1,
            borderColor: feedback.tipo === 'ok' ? '#2e7d32' : '#c62828',
          }}
        >
          <Text
            style={{
              fontSize: 12,
              fontWeight: '600',
              color: feedback.tipo === 'ok' ? '#1b5e20' : '#b71c1c',
            }}
          >
            {feedback.texto}
          </Text>
        </View>
      )}
    </View>
  );
}