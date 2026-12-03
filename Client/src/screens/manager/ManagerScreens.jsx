import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, Alert, RefreshControl } from 'react-native';
import { metricsApi, pickupsApi, routesApi } from '../../api/reciclayaApi';
import { useCollectorTracker } from '../../hooks/useCollectorTracker';
import { SectionCard, StatusBadge } from '../../components/CommonComponents';
import { useAuth } from '../../context/AuthContext';

export function ManagerConsoleScreen() {
  const { logout, user } = useAuth();
  const [pickups, setPickups] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [summary, setSummary] = useState(null);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [activePickupId, setActivePickupId] = useState(null);
  const [trackingEnabled, setTrackingEnabled] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(async () => {
    setRefreshing(true);
    try {
      const [pRes, rRes, mRes] = await Promise.all([
        pickupsApi.list({ status: 'all', managerId: user?.id }),
        routesApi.list(),
        metricsApi.summary(),
      ]);

      const listaSolicitudes = pRes?.items || [];
      // Solo las rutas de este gestor
      const listaRutas = (rRes?.items || []).filter(
        (r) => !user?.id || String(r.managerId) === String(user.id)
      );

      setPickups(listaSolicitudes);
      setRoutes(listaRutas);
      setSelectedRouteId((prev) => prev || listaRutas[0]?.id || null);
      setSummary(mRes || null);
    } catch (err) {
      Alert.alert('Aviso', err?.message || 'No se pudieron cargar los datos de operación.');
    } finally {
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const { isTracking, lastSentAt, lastCoords } = useCollectorTracker({
    enabled: trackingEnabled,
    routeId: selectedRouteId,
    activePickupId,
  });

  async function handleStatusChange(pickup, nextStatus, confirmationMsg) {
    try {
      await pickupsApi.updateStatus(pickup.id, nextStatus);
      if (nextStatus === 'in_progress') {
        setActivePickupId(pickup.id);
        setTrackingEnabled(true);
      }
      await loadData();
      Alert.alert('Actualizado', confirmationMsg);
    } catch (err) {
      Alert.alert('Aviso', err?.message || 'No se pudo actualizar el estado.');
    }
  }

  return (
    <ScrollView
      className="flex-1 bg-brand-surface px-4 pt-12"
      contentContainerStyle={{ paddingBottom: 36 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadData} />}
    >
      <View className="flex-row items-center justify-between mb-4">
        <View>
          <Text className="text-xs font-semibold text-brand-primary">Rol Gestor · Pacífico</Text>
          <Text className="text-xl font-bold text-slate-900">Operación y Rutas</Text>
        </View>
        <TouchableOpacity
          onPress={logout}
          className="px-3 py-1.5 rounded-xl bg-white border border-slate-200"
        >
          <Text className="text-xs font-semibold text-slate-700">Salir</Text>
        </TouchableOpacity>
      </View>

      <SectionCard className="mb-4">
        <View className="flex-row items-center justify-between">
          <Text className="text-sm font-bold text-slate-900">Rastreo GPS cada 10s</Text>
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
              {isTracking ? 'Activo (10s)' : 'Pausado'}
            </Text>
          </TouchableOpacity>
        </View>
        <Text className="text-xs text-slate-500 mt-1">
          Último envío: {lastSentAt ? new Date(lastSentAt).toLocaleTimeString() : 'Pendiente'}
        </Text>
        {lastCoords && (
          <Text className="text-xs text-slate-600 mt-0.5">
            Coords: {lastCoords.lat.toFixed(4)}, {lastCoords.lng.toFixed(4)}
          </Text>
        )}
      </SectionCard>

      <SectionCard className="mb-4">
        <Text className="text-sm font-bold text-slate-900 mb-2">Rutas asignadas</Text>
        <View className="flex-row flex-wrap gap-2">
          {routes.map((r) => {
            const active = r.id === selectedRouteId;
            return (
              <TouchableOpacity
                key={r.id}
                onPress={() => setSelectedRouteId(r.id)}
                className={`px-3 py-2 rounded-xl border ${
                  active ? 'bg-brand-primary border-brand-primary' : 'bg-white border-slate-200'
                }`}
              >
                <Text className={`text-xs font-bold ${active ? 'text-white' : 'text-slate-700'}`}>
                  {r.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </SectionCard>

      <Text className="text-sm font-bold text-slate-900 mb-2">Solicitudes asignadas a ti</Text>
      {pickups.length === 0 ? (
        <SectionCard className="mb-3">
          <Text className="text-xs text-slate-500">No tienes solicitudes asignadas.</Text>
        </SectionCard>
      ) : (
        pickups.map((p) => (
          <SectionCard key={p.id} className="mb-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-sm font-bold text-slate-900">
                {p.code} · {p.wasteLabel}
              </Text>
              <StatusBadge status={p.status} />
            </View>
            <Text className="text-xs text-slate-500 mt-1">
              {p.zone} — {p.address}
            </Text>

            <View className="flex-row gap-2 mt-3">
              {p.status === 'pending' && (
                <TouchableOpacity
                  onPress={() =>
                    handleStatusChange(p, 'in_progress', 'Solicitud aceptada y puesta en proceso')
                  }
                  className="flex-1 py-2.5 rounded-xl bg-brand-primary items-center"
                >
                  <Text className="text-xs font-bold text-white">Aceptar solicitud</Text>
                </TouchableOpacity>
              )}
              {p.status === 'in_progress' && (
                <TouchableOpacity
                  onPress={() =>
                    handleStatusChange(p, 'completed', 'Recolección registrada exitosamente')
                  }
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 items-center"
                >
                  <Text className="text-xs font-bold text-white">Registrar recolección</Text>
                </TouchableOpacity>
              )}
            </View>
          </SectionCard>
        ))
      )}

      {summary?.kpis && (
        <SectionCard>
          <Text className="text-sm font-bold text-slate-900 mb-1">Métricas ambientales</Text>
          <Text className="text-xs text-slate-600">
            Volumen estimado total: {summary.kpis.totalKg} kg · Atendidas:{' '}
            {summary.kpis.completedCount}
          </Text>
        </SectionCard>
      )}
    </ScrollView>
  );
}