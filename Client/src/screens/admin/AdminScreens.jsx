import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { centersApi, metricsApi, pickupsApi } from '../../api/reciclayaApi';
import { SectionCard, StatusBadge } from '../../components/CommonComponents';
import { AsignarGestorPanel } from '../../components/AsignarGestorPanel';
import { useAuth } from '../../context/AuthContext';
import { usePickupSocket } from '../../hooks/usePickupSocket';
import { mostrarAlerta } from '../../utils/alerta';

export function AdminDashboardScreen() {
  const { logout } = useAuth();
  const [summary, setSummary] = useState(null);
  const [centers, setCenters] = useState([]);
  const [pickups, setPickups] = useState([]);
  const [selectedZone, setSelectedZone] = useState('all');
  const [loadError, setLoadError] = useState(null);

  const loadAdminData = useCallback(async () => {
    try {
      const [mRes, cRes, pRes] = await Promise.all([
        metricsApi.summary(),
        centersApi.list(selectedZone, { includeInactive: true }),
        pickupsApi.list({ status: 'all' }),
      ]);
      setSummary(mRes);
      setCenters(cRes.items || []);
      setPickups(pRes.items || []);
      setLoadError(null);
    } catch (err) {
      setLoadError(err.message);
    }
  }, [selectedZone]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  usePickupSocket({
    onEvent: (ev) => {
      if (ev.type === 'pickup:status_changed' || ev.type === 'pickup:created') loadAdminData();
    },
  });

  async function toggleCenter(center) {
    try {
      await centersApi.toggleAvailability(center.id, !center.available);
      await loadAdminData();
    } catch (err) {
      mostrarAlerta('Error', err.message);
    }
  }

  const filteredPickups =
    selectedZone === 'all'
      ? pickups
      : pickups.filter((item) => !item.zone || item.zone === selectedZone);

  return (
    <ScrollView
      className="flex-1 bg-brand-surface px-4 pt-12"
      contentContainerStyle={{ paddingBottom: 36 }}
    >
      <View className="flex-row items-center justify-between mb-4">
        <View>
          <Text className="text-xs font-semibold text-brand-primary">Rol Administrador</Text>
          <Text className="text-xl font-bold text-slate-900">Panel Buenaventura</Text>
        </View>
        <TouchableOpacity
          onPress={logout}
          className="px-3 py-1.5 rounded-xl bg-white border border-slate-200"
        >
          <Text className="text-xs font-semibold text-slate-700">Cerrar sesión</Text>
        </TouchableOpacity>
      </View>

      {loadError && <Text className="text-xs text-red-600 mb-4">{loadError}</Text>}

      {summary && (
        <View className="flex-row gap-2 mb-4">
          <SectionCard className="flex-1">
            <Text className="text-[11px] text-slate-500">Solicitudes</Text>
            <Text className="text-xl font-extrabold text-slate-900">
              {summary.kpis.totalPickups}
            </Text>
          </SectionCard>
          <SectionCard className="flex-1">
            <Text className="text-[11px] text-slate-500">Atendidas</Text>
            <Text className="text-xl font-extrabold text-brand-primary">
              {summary.kpis.completedCount}
            </Text>
          </SectionCard>
          <SectionCard className="flex-1">
            <Text className="text-[11px] text-slate-500">Kg estimados</Text>
            <Text className="text-xl font-extrabold text-slate-900">{summary.kpis.totalKg}</Text>
          </SectionCard>
        </View>
      )}

      <SectionCard className="mb-4">
        <Text className="text-sm font-bold text-slate-900 mb-2">Zonas y filtros</Text>
        <View className="flex-row flex-wrap gap-2">
          {['all', 'Pueblo Nuevo', 'Zona Centro', 'La Playita'].map((z) => (
            <TouchableOpacity
              key={z}
              onPress={() => setSelectedZone(z)}
              className={`px-3 py-1.5 rounded-full ${
                selectedZone === z ? 'bg-brand-primary' : 'bg-brand-surface'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  selectedZone === z ? 'text-white' : 'text-slate-700'
                }`}
              >
                {z === 'all' ? 'Todas las zonas' : z}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </SectionCard>

      <Text className="text-sm font-bold text-slate-900 mb-2">
        Solicitudes de recolección ({filteredPickups.length})
      </Text>
      {filteredPickups.length === 0 ? (
        <SectionCard className="mb-4">
          <Text className="text-xs text-slate-500">
            No hay solicitudes para mostrar en este filtro.
          </Text>
        </SectionCard>
      ) : (
        filteredPickups.map((item) => (
          <SectionCard key={item.id} className="mb-3">
            <Text className="text-sm font-bold text-slate-900">
              {item.code || `Solicitud #${item.id}`} — {item.wasteLabel || item.wasteType}
            </Text>
            <Text className="text-xs text-slate-600 mt-1">
              Zona: {item.zone || 'Sin zona'} · Gestor: {item.managerName || 'Sin asignar'}
            </Text>
            <View className="flex-row mt-1">
              <StatusBadge status={item.status} />
            </View>
            {item.address ? (
              <Text className="text-xs text-slate-500 mt-0.5">{item.address}</Text>
            ) : null}

            {(item.status === 'pending' || item.status === 'in_progress') && (
              <AsignarGestorPanel solicitud={item} onActualizado={loadAdminData} />
            )}
          </SectionCard>
        ))
      )}

      <Text className="text-sm font-bold text-slate-900 mt-2 mb-2">Puntos de reciclaje</Text>
      {centers.map((c) => (
        <SectionCard key={c.id} className="mb-3">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm font-bold text-slate-900">{c.name}</Text>
            <TouchableOpacity
              onPress={() => toggleCenter(c)}
              className={`px-3 py-1 rounded-full ${
                c.available ? 'bg-brand-mint' : 'bg-slate-200'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  c.available ? 'text-brand-primary' : 'text-slate-600'
                }`}
              >
                {c.available ? 'Disponible' : 'Inactivo'}
              </Text>
            </TouchableOpacity>
          </View>
          <Text className="text-xs text-slate-500 mt-1">{c.address}</Text>
        </SectionCard>
      ))}
    </ScrollView>
  );
}