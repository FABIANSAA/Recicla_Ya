
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
} from 'react-native';

import { metricsApi, pickupsApi, routesApi } from '../../api/reciclayaApi';
import { useCollectorTracker } from '../../hooks/useCollectorTracker';
import { usePickupSocket } from '../../hooks/usePickupSocket';
import { mostrarAlerta } from '../../utils/alerta';
import { SectionCard, StatusBadge } from '../../components/CommonComponents';
import { useAuth } from '../../context/AuthContext';

const FILTROS = [
  { id: 'all', label: 'Todas' },
  { id: 'pending', label: 'Pendientes' },
  { id: 'in_progress', label: 'En proceso' },
  { id: 'completed', label: 'Atendidas' },
];

export function ManagerConsoleScreen() {
  const { logout, user } = useAuth();

  const [pickups, setPickups] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [summary, setSummary] = useState(null);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [acceptedPickupId, setAcceptedPickupId] = useState(null);
  const [trackingEnabled, setTrackingEnabled] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filtro, setFiltro] = useState('all');

  const loadData = useCallback(async () => {
    if (!user?.id) {
      mostrarAlerta('Aviso', 'No se pudo identificar al gestor autenticado.');
      return;
    }

    setRefreshing(true);

    try {
      const [pRes, rRes, mRes] = await Promise.all([
        pickupsApi.list({
          status: 'all',
          managerId: user.id,
        }),
        routesApi.list(),
        metricsApi.summary(),
      ]);

      // Recuperar todas las solicitudes devueltas por el servidor
      const listaSolicitudes = Array.isArray(pRes?.items)
        ? pRes.items
        : Array.isArray(pRes?.solicitudes)
          ? pRes.solicitudes
          : [];

      // Solo las rutas pertenecientes al gestor actual
      const listaRutas = (rRes?.items || []).filter(
        (r) => String(r.managerId) === String(user.id)
      );

      setPickups(listaSolicitudes);
      setRoutes(listaRutas);

      setSelectedRouteId((prev) => {
        const existe = listaRutas.some((r) => String(r.id) === String(prev));
        return existe ? prev : listaRutas[0]?.id || null;
      });

      setSummary(mRes || null);
    } catch (err) {
      mostrarAlerta(
        'Error',
        err?.message || 'No se pudieron cargar las solicitudes asignadas.'
      );
    } finally {
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // La última aceptada o, al volver a abrir la app, la que siga en proceso
  const enProceso = pickups.filter((p) => p.status === 'in_progress');
  const activePickupId = (enProceso.find((p) => p.id === acceptedPickupId) || enProceso[0])?.id;

  const { isTracking, lastSentAt, lastCoords, locationError } = useCollectorTracker({
    enabled: trackingEnabled,
    routeId: selectedRouteId,
    activePickupId,
  });

  // Muestra al instante las solicitudes nuevas o reasignadas
  usePickupSocket({
    onEvent: (ev) => {
      if (ev.type === 'pickup:status_changed' || ev.type === 'pickup:created') loadData();
    },
  });

  const solicitudesFiltradas = useMemo(() => {
    if (filtro === 'all') return pickups;

    return pickups.filter((p) => p.status === filtro);
  }, [pickups, filtro]);

  const totalPendientes = pickups.filter(
    (p) => p.status === 'pending'
  ).length;

  const totalProceso = pickups.filter(
    (p) => p.status === 'in_progress'
  ).length;

  const totalAtendidas = pickups.filter(
    (p) => p.status === 'completed'
  ).length;

  async function handleStatusChange(pickup, nextStatus, mensaje) {
    try {
      await pickupsApi.updateStatus(pickup.id, nextStatus);

      if (nextStatus === 'in_progress') {
        setAcceptedPickupId(pickup.id);
        setTrackingEnabled(true);
      }

      await loadData();

      mostrarAlerta('Actualizado', mensaje);
    } catch (err) {
      mostrarAlerta(
        'Aviso',
        err?.message || 'No se pudo actualizar la solicitud.'
      );
    }
  }

  return (
    <ScrollView
      className="flex-1 bg-brand-surface"
      contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 48, paddingBottom: 36 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={loadData} />
      }
    >
      {/* ENCABEZADO */}
      <View className="flex-row items-center justify-between mb-4">
        <View>
          <Text className="text-xs font-semibold text-brand-primary">
            Rol Gestor · ReciclaYa
          </Text>

          <Text className="text-xl font-bold text-slate-900">
            Mis solicitudes
          </Text>

          <Text className="text-xs text-slate-500 mt-1">
            {user?.nombre || user?.name || 'Gestor ambiental'}
          </Text>
        </View>

        <TouchableOpacity
          onPress={logout}
          className="px-3 py-1.5 rounded-xl bg-white border border-slate-200"
        >
          <Text className="text-xs font-semibold text-slate-700">
            Salir
          </Text>
        </TouchableOpacity>
      </View>

      {/* RESUMEN */}
      <SectionCard className="mb-4">
        <Text className="text-sm font-bold text-slate-900 mb-3">
          Resumen de solicitudes asignadas
        </Text>

        <View className="flex-row justify-between">
          <View>
            <Text className="text-2xl font-bold text-slate-900">
              {pickups.length}
            </Text>
            <Text className="text-xs text-slate-500">Total</Text>
          </View>

          <View>
            <Text className="text-2xl font-bold text-amber-600">
              {totalPendientes}
            </Text>
            <Text className="text-xs text-slate-500">Pendientes</Text>
          </View>

          <View>
            <Text className="text-2xl font-bold text-blue-600">
              {totalProceso}
            </Text>
            <Text className="text-xs text-slate-500">En proceso</Text>
          </View>

          <View>
            <Text className="text-2xl font-bold text-emerald-600">
              {totalAtendidas}
            </Text>
            <Text className="text-xs text-slate-500">Atendidas</Text>
          </View>
        </View>
      </SectionCard>

      {/* RASTREO GPS */}
      <SectionCard className="mb-4">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-bold text-slate-900">
            Rastreo GPS cada 10s
          </Text>

          <TouchableOpacity
            onPress={() => setTrackingEnabled((v) => !v)}
            className={`px-3 py-1.5 rounded-full ${
              trackingEnabled ? 'bg-brand-primary' : 'bg-slate-200'
            }`}
          >
            <Text
              className={`text-xs font-bold ${
                trackingEnabled ? 'text-white' : 'text-slate-700'
              }`}
            >
              {isTracking ? 'Activo' : 'Pausado'}
            </Text>
          </TouchableOpacity>
        </View>

        <Text className="text-xs text-slate-500 mt-1">
          Último envío:{' '}
          {lastSentAt
            ? new Date(lastSentAt).toLocaleTimeString()
            : 'Pendiente'}
        </Text>

        {locationError && (
          <Text className="text-xs text-red-600 mt-1">{locationError}</Text>
        )}

        {lastCoords && (
          <Text className="text-xs text-slate-600 mt-1">
            Coordenadas: {lastCoords.lat.toFixed(4)},{' '}
            {lastCoords.lng.toFixed(4)}
          </Text>
        )}
      </SectionCard>

      {/* RUTAS */}
      <SectionCard className="mb-4">
        <Text className="text-sm font-bold text-slate-900 mb-2">
          Mis rutas asignadas
        </Text>

        {routes.length === 0 ? (
          <Text className="text-xs text-slate-500">
            No tienes rutas asignadas.
          </Text>
        ) : (
          <View className="flex-row flex-wrap gap-2">
            {routes.map((r) => {
              const active = String(r.id) === String(selectedRouteId);

              return (
                <TouchableOpacity
                  key={r.id}
                  onPress={() => setSelectedRouteId(r.id)}
                  className={`px-3 py-2 rounded-xl border ${
                    active
                      ? 'bg-brand-primary border-brand-primary'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      active ? 'text-white' : 'text-slate-700'
                    }`}
                  >
                    {r.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}
      </SectionCard>

      {/* FILTROS */}
      <Text className="text-sm font-bold text-slate-900 mb-2">
        Solicitudes asignadas a ti
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        className="mb-3"
      >
        <View className="flex-row gap-2">
          {FILTROS.map((item) => (
            <TouchableOpacity
              key={item.id}
              onPress={() => setFiltro(item.id)}
              className={`px-4 py-2 rounded-full border ${
                filtro === item.id
                  ? 'bg-brand-primary border-brand-primary'
                  : 'bg-white border-slate-200'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  filtro === item.id ? 'text-white' : 'text-slate-700'
                }`}
              >
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>

      {/* LISTADO COMPLETO */}
      {solicitudesFiltradas.length === 0 ? (
        <SectionCard className="mb-3">
          <Text className="text-sm font-semibold text-slate-700">
            No hay solicitudes para mostrar.
          </Text>

          <Text className="text-xs text-slate-500 mt-1">
            Cuando el administrador te asigne solicitudes, aparecerán aquí.
          </Text>
        </SectionCard>
      ) : (
        solicitudesFiltradas.map((p) => (
          <SectionCard key={p.id} className="mb-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-bold text-slate-900">
                {p.code || `Solicitud #${p.id}`}
              </Text>

              <StatusBadge status={p.status} />
            </View>

            <Text className="text-sm font-semibold text-slate-800 mt-2">
              {p.wasteLabel || p.wasteType || 'Residuo no especificado'}
            </Text>

            <View className="mt-2 gap-1">
              <Text className="text-xs text-slate-600">
                Ciudadano: {p.citizenName || 'No disponible'}
              </Text>

              <Text className="text-xs text-slate-600">
                Zona: {p.zone || 'No especificada'}
              </Text>

              <Text className="text-xs text-slate-600">
                Dirección: {p.address || 'No especificada'}
              </Text>

              <Text className="text-xs text-slate-600">
                Cantidad: {p.quantityLabel || 'No especificada'}
              </Text>

              <Text className="text-xs text-slate-600">
                Fecha: {p.preferredDate || 'No especificada'}
              </Text>

              {p.timeSlot ? (
                <Text className="text-xs text-slate-600">
                  Horario: {p.timeSlot}
                </Text>
              ) : null}

              {p.description ? (
                <Text className="text-xs text-slate-600">
                  Descripción: {p.description}
                </Text>
              ) : null}
            </View>

            {/* ACCIONES */}
            <View className="flex-row gap-2 mt-3">
              {p.status === 'pending' && (
                <TouchableOpacity
                  onPress={() =>
                    handleStatusChange(
                      p,
                      'in_progress',
                      'Solicitud aceptada y puesta en proceso.'
                    )
                  }
                  className="flex-1 py-2.5 rounded-xl bg-brand-primary items-center"
                >
                  <Text className="text-xs font-bold text-white">
                    Aceptar solicitud
                  </Text>
                </TouchableOpacity>
              )}

              {p.status === 'in_progress' && (
                <TouchableOpacity
                  onPress={() =>
                    handleStatusChange(
                      p,
                      'completed',
                      'Recolección registrada exitosamente.'
                    )
                  }
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 items-center"
                >
                  <Text className="text-xs font-bold text-white">
                    Registrar recolección
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </SectionCard>
        ))
      )}

      {/* MÉTRICAS */}
      {summary?.kpis && (
        <SectionCard>
          <Text className="text-sm font-bold text-slate-900 mb-1">
            Métricas ambientales
          </Text>

          <Text className="text-xs text-slate-600">
            Volumen estimado total: {summary.kpis.totalKg} kg
          </Text>

          <Text className="text-xs text-slate-600">
            Atendidas: {summary.kpis.completedCount}
          </Text>
        </SectionCard>
      )}
    </ScrollView>
  );
}
