import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Linking,
  RefreshControl,
} from 'react-native';
import { centersApi, pickupsApi } from '../../api/reciclayaApi';
import { useAuth } from '../../context/AuthContext';
import { getSesionActual } from '../../context/sessionStore';
import { usePickupSocket } from '../../hooks/usePickupSocket';
import { useCollectorTracker } from '../../hooks/useCollectorTracker';
import { SectionCard, StatusBadge, StepIndicator } from '../../components/CommonComponents';
import { AsignarGestorPanel } from '../../components/AsignarGestorPanel';
import { MapboxCanvas } from '../../components/MapboxCanvas';
import { mostrarAlerta } from '../../utils/alerta';

// --- Catálogos y constantes ---

const WASTE_OPTIONS = [
  {
    id: 'recyclable',
    title: 'Reciclable',
    subtitle: 'Plástico, vidrio, papel, cartón y metal',
    tips: [
      'Enjuaga los envases antes de entregarlos',
      'Aplasta botellas y cajas para ahorrar espacio',
      'Mantén el papel y el cartón secos',
    ],
  },
  {
    id: 'organic',
    title: 'Orgánico',
    subtitle: 'Restos de comida, cáscaras y residuos de jardín',
    tips: [
      'Usa una bolsa biodegradable o compostable',
      'Escurre los líquidos antes de empacar',
      'Entrégalo el mismo día para evitar olores',
    ],
  },
  {
    id: 'non_recyclable',
    title: 'No aprovechable',
    subtitle: 'Residuos que no se pueden reciclar',
    tips: [
      'Usa una bolsa negra bien cerrada',
      'No lo mezcles con reciclables ni orgánicos',
      'Separa los objetos cortopunzantes',
    ],
  },
];

const QUANTITY_OPTIONS = [
  { id: 'low', label: 'Poca', desc: 'Hasta 1 bolsa pequeña (<= 2 kg)' },
  { id: 'medium', label: 'Media', desc: '2 a 3 bolsas (<= 8 kg)' },
  { id: 'high', label: 'Bastante', desc: '4 bolsas o más (>= 20 kg o más)' },
];

// Usa estados compatibles con el backend (pendiente, en_proceso, atendida, cancelada)
const STATUS_ACTIONS = [
  { key: 'in_progress', label: 'En proceso' },
  { key: 'completed', label: 'Culminar (Atendida)' },
];

function getRoleInfo(user) {
  const sesion = typeof getSesionActual === 'function' ? getSesionActual() : {};
  const rolActual = String(user?.rol || user?.role || sesion?.rol || '').toLowerCase();
  const isAdmin = rolActual === 'administrador' || rolActual === 'admin';
  const isGestor = rolActual === 'gestor';
  const canManage = isAdmin || isGestor;
  return { rolActual, isAdmin, isGestor, canManage };
}

function getAssignedGestorId(item) {
  return (
    item?.gestorId ??
    item?.gestor_id ??
    item?.managerId ??
    item?.usuarioGestorId ??
    item?.asignadoA ??
    null
  );
}

// --- Pantallas ---

export function RecyclingPointsScreen({ navigation }) {
  const [points, setPoints] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadPoints = useCallback(async () => {
    setLoading(true);
    try {
      const res = await centersApi.list('all');
      const list = res.items || [];
      setPoints(list);
      setSelected((prev) => prev || list[0] || null);
    } catch (_) {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPoints();
  }, [loadPoints]);

  return (
    <View className="flex-1 bg-brand-surface">
      <View className="px-4 pt-12 pb-3 bg-white border-b border-slate-100">
        <Text className="text-xl font-bold text-slate-900">Puntos de reciclaje</Text>
        <Text className="text-xs text-slate-500">
          {loading ? 'Actualizando puntos...' : 'Puntos disponibles en Buenaventura'}
        </Text>
      </View>

      <MapboxCanvas
        points={points}
        selectedPoint={selected}
        onSelectPoint={(pt) => setSelected(pt)}
      />

      {selected && (
        <View className="p-4 bg-white rounded-t-3xl border-t border-slate-100">
          <View className="flex-row items-center justify-between">
            <Text className="text-base font-bold text-slate-900">{selected.name}</Text>
            <View className="px-3 py-1 rounded-full bg-brand-mint">
              <Text className="text-xs font-semibold text-brand-primary">
                {selected.available ? 'Disponible' : 'Cerrado'}
              </Text>
            </View>
          </View>
          <Text className="text-xs text-slate-500 mt-1">
            {selected.address}
          </Text>

          <TouchableOpacity
            onPress={() => navigation.navigate('PointDetail', { point: selected })}
            className="mt-3 py-3.5 rounded-xl bg-brand-primary items-center"
          >
            <Text className="text-sm font-bold text-white">Ver ficha del punto</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

export function PointDetailScreen({ route, navigation }) {
  const { point } = route.params;

  return (
    <ScrollView className="flex-1 bg-brand-surface px-4 pt-12">
      <TouchableOpacity onPress={() => navigation.goBack()} className="mb-4">
        <Text className="text-sm font-semibold text-brand-primary">&lt; Volver</Text>
      </TouchableOpacity>

      <SectionCard>
        <View className="flex-row items-center justify-between mb-2">
          <Text className="text-xl font-bold text-slate-900">{point.name}</Text>
          <View className="px-3 py-1 rounded-full bg-brand-mint">
            <Text className="text-xs font-semibold text-brand-primary">
              {point.available ? 'Disponible' : 'Cerrado'}
            </Text>
          </View>
        </View>

        <Text className="text-xs font-bold text-slate-700 mt-3">Residuos que recibe:</Text>
        <Text className="text-sm text-slate-600 mt-0.5">
          {(point.materials || []).join(', ')}
        </Text>

        <Text className="text-xs font-bold text-slate-700 mt-3">Horario:</Text>
        <Text className="text-sm text-slate-600 mt-0.5">{point.schedule}</Text>

        <Text className="text-xs font-bold text-slate-700 mt-3">Ubicación:</Text>
        <Text className="text-sm text-slate-600 mt-0.5">{point.address}</Text>

        <TouchableOpacity
          onPress={() =>
            Linking.openURL(
              `https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}`
            )
          }
          className="mt-5 py-3.5 rounded-xl bg-brand-primary items-center"
        >
          <Text className="text-white font-bold text-sm">Cómo llegar</Text>
        </TouchableOpacity>
      </SectionCard>
    </ScrollView>
  );
}

export function CreatePickupWizard({ navigation }) {
  const { user } = useAuth();
  const [step, setStep] = useState(1);
  const [wasteType, setWasteType] = useState('recyclable');
  const [quantityLevel, setQuantityLevel] = useState('low');
  const [address, setAddress] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdPickup, setCreatedPickup] = useState(null);

  const selectedWaste = WASTE_OPTIONS.find((w) => w.id === wasteType) || WASTE_OPTIONS[0];
  const selectedQty = QUANTITY_OPTIONS.find((q) => q.id === quantityLevel) || QUANTITY_OPTIONS[0];

  async function handleSubmit() {
    setSubmitting(true);
    try {
      const created = await pickupsApi.create({
        userId: user?.id,
        zone: user?.zona || user?.zone,
        wasteType,
        quantityLevel,
        address,
        description,
      });
      setCreatedPickup(created);
      setStep(4);
    } catch (err) {
      mostrarAlerta('Error al enviar', err.message || 'Verifica la conexión con el servidor.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView
      className="flex-1 bg-brand-surface px-4 pt-12"
      contentContainerStyle={{ paddingBottom: 40 }}
    >
      <View className="flex-row items-center justify-between mb-2">
        <TouchableOpacity
          onPress={() => (step > 1 && step < 4 ? setStep(step - 1) : navigation.goBack())}
        >
          <Text className="text-sm font-semibold text-brand-primary">&lt; Volver</Text>
        </TouchableOpacity>
        {step < 4 && (
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <Text className="text-xs font-semibold text-slate-500">Cancelar</Text>
          </TouchableOpacity>
        )}
      </View>

      {step <= 3 && (
        <>
          <Text className="text-xl font-bold text-slate-900">Nueva solicitud</Text>
          <Text className="text-xs text-slate-500">
            Paso {step} de 3 ·{' '}
            {step === 1
              ? 'Tipo de residuo'
              : step === 2
              ? 'Cantidad y detalles'
              : 'Confirma tu solicitud'}
          </Text>
          <StepIndicator currentStep={step} />
        </>
      )}

      {step === 1 && (
        <View className="gap-3">
          {WASTE_OPTIONS.map((opt) => {
            const active = opt.id === wasteType;
            return (
              <TouchableOpacity
                key={opt.id}
                onPress={() => setWasteType(opt.id)}
                className={`p-4 rounded-2xl border ${
                  active ? 'bg-white border-brand-primary' : 'bg-white border-slate-200'
                }`}
              >
                <View className="flex-row items-center justify-between">
                  <Text className="text-base font-bold text-slate-900">{opt.title}</Text>
                  <View
                    className={`w-5 h-5 rounded-full border-2 items-center justify-center ${
                      active ? 'border-brand-primary' : 'border-slate-300'
                    }`}
                  >
                    {active && <View className="w-2.5 h-2.5 rounded-full bg-brand-primary" />}
                  </View>
                </View>
                <Text className="text-xs text-slate-500 mt-1">{opt.subtitle}</Text>
              </TouchableOpacity>
            );
          })}

          <View className="p-4 rounded-2xl bg-brand-mint border border-emerald-200 mt-1">
            <Text className="text-xs font-bold text-brand-dark mb-1.5">
              Así lo entregas · {selectedWaste.title}
            </Text>
            {selectedWaste.tips.map((tip) => (
              <Text key={tip} className="text-xs text-slate-700 leading-5">
                - {tip}
              </Text>
            ))}
          </View>

          <TouchableOpacity
            onPress={() => setStep(2)}
            className="mt-2 py-3.5 rounded-xl bg-brand-primary items-center"
          >
            <Text className="text-white font-bold">Siguiente</Text>
          </TouchableOpacity>
        </View>
      )}

      {step === 2 && (
        <View className="gap-4">
          <SectionCard>
            <Text className="text-sm font-bold text-slate-900 mb-2">Cantidad estimada</Text>
            <View className="flex-row gap-2 mb-3">
              {QUANTITY_OPTIONS.map((q) => {
                const active = q.id === quantityLevel;
                return (
                  <TouchableOpacity
                    key={q.id}
                    onPress={() => setQuantityLevel(q.id)}
                    className={`flex-1 py-2.5 rounded-xl items-center border ${
                      active
                        ? 'bg-brand-primary border-brand-primary'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${active ? 'text-white' : 'text-slate-700'}`}
                    >
                      {q.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <View className="p-3 rounded-xl bg-brand-surface">
              <Text className="text-xs font-semibold text-slate-800">{selectedQty.desc}</Text>
            </View>

            <Text className="text-xs font-bold text-slate-700 mt-4 mb-1">
              Ubicación de recolección
            </Text>
            <TextInput
              value={address}
              onChangeText={setAddress}
              placeholder="Ej: Barrio Pueblo Nuevo, Calle 5 #12-30"
              className="bg-brand-surface border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900"
            />

            <Text className="text-xs font-bold text-slate-700 mt-4 mb-1">
              Descripción (opcional)
            </Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Ej: Bolsas de plástico y cartón"
              multiline
              className="bg-brand-surface border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-slate-900"
            />
          </SectionCard>

          <TouchableOpacity
            onPress={() =>
              address.trim()
                ? setStep(3)
                : mostrarAlerta('Falta la dirección', 'Escribe dónde recogemos los residuos.')
            }
            className="py-3.5 rounded-xl bg-brand-primary items-center"
          >
            <Text className="text-white font-bold">Siguiente</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setStep(1)}
            className="py-3 rounded-xl bg-white border border-slate-200 items-center"
          >
            <Text className="text-slate-700 font-semibold">Atrás</Text>
          </TouchableOpacity>
        </View>
      )}

      {step === 3 && (
        <View className="gap-4">
          <SectionCard>
            <Text className="text-xs text-slate-500">Tipo de residuo</Text>
            <Text className="text-base font-bold text-brand-primary mb-3">
              {selectedWaste.title}
            </Text>

            <Text className="text-xs text-slate-500">Cantidad estimada</Text>
            <Text className="text-sm font-semibold text-slate-900 mb-3">
              {selectedQty.label} — {selectedQty.desc}
            </Text>

            <Text className="text-xs text-slate-500">Ubicación</Text>
            <Text className="text-sm font-semibold text-slate-900 mb-3">{address}</Text>

            <Text className="text-xs text-slate-500">Descripción</Text>
            <Text className="text-sm text-slate-800 mb-3">
              {description.trim() || 'Sin descripción adicional'}
            </Text>

            <View className="p-3 rounded-xl bg-brand-mint">
              <Text className="text-xs text-brand-dark">
                Un recolector será asignado a tu ruta y podrás seguirlo en tiempo real.
              </Text>
            </View>
          </SectionCard>

          <TouchableOpacity
            onPress={handleSubmit}
            disabled={submitting}
            className="py-4 rounded-xl bg-brand-primary items-center"
          >
            <Text className="text-white font-bold">
              {submitting ? 'Enviando...' : 'Enviar solicitud'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setStep(2)}
            className="py-3 rounded-xl bg-white border border-slate-200 items-center"
          >
            <Text className="text-slate-700 font-semibold">Atrás</Text>
          </TouchableOpacity>
        </View>
      )}

      {step === 4 && createdPickup && (
        <SectionCard className="items-center mt-6 py-8">
          <View className="w-14 h-14 rounded-full bg-brand-mint items-center justify-center mb-4">
            <Text className="text-2xl font-bold text-brand-primary">✓</Text>
          </View>
          <Text className="text-xl font-bold text-slate-900">¡Solicitud enviada!</Text>
          <Text className="text-xs font-bold text-brand-primary mt-1">{createdPickup.code}</Text>
          <Text className="text-sm text-slate-600 text-center mt-2">
            {createdPickup.wasteLabel} · {createdPickup.quantityLabel}
          </Text>
          <Text className="text-xs text-slate-500 text-center mt-1">{createdPickup.address}</Text>

          <TouchableOpacity
            onPress={() => navigation.navigate('MainTabs', { screen: 'Solicitudes' })}
            className="mt-6 w-full py-3.5 rounded-xl bg-brand-primary items-center"
          >
            <Text className="text-white font-bold">Ver mis solicitudes</Text>
          </TouchableOpacity>
        </SectionCard>
      )}
    </ScrollView>
  );
}

export function MyPickupsScreen({ navigation }) {
  const { user } = useAuth();
  const { isAdmin, isGestor } = getRoleInfo(user);

  const [filter, setFilter] = useState('all');
  const [items, setItems] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const loadPickups = useCallback(async () => {
    setRefreshing(true);
    try {
      // Se traen todas las solicitudes del usuario y se filtra por pestaña en pantalla
      // (así cada pestaña puede mostrar su contador sin hacer más peticiones)
      const params = { status: 'all' };
      if (isGestor) {
        // El gestor solo ve las solicitudes que el administrador le asignó
        if (!user?.id) {
          setItems([]);
          return;
        }
        params.managerId = user.id;
      } else if (!isAdmin && user?.id) {
        params.userId = user.id;
      }
      const res = await pickupsApi.list(params);
      let lista = res.items || [];

      if (isGestor) {
        const gestorIdActual = String(user.id);
        lista = lista.filter((item) => String(getAssignedGestorId(item) ?? '') === gestorIdActual);
      }

      setItems(lista);
      setLoadError(null);
    } catch (err) {
      setItems([]);
      setLoadError(err?.message || 'No se pudieron cargar las solicitudes.');
    } finally {
      setRefreshing(false);
    }
  }, [isAdmin, isGestor, user?.id]);

  useEffect(() => {
    loadPickups();
  }, [loadPickups]);

  usePickupSocket({
    onEvent: (ev) => {
      if (ev.type === 'pickup:status_changed' || ev.type === 'pickup:created') {
        loadPickups();
      }
    },
  });

  const tabs = [
    { key: 'all', label: 'Todas' },
    { key: 'pending', label: isGestor ? 'Asignadas' : 'Pendientes' },
    { key: 'in_progress', label: 'En proceso' },
    { key: 'completed', label: 'Atendidas' },
  ];
  if (isGestor || isAdmin) tabs.push({ key: 'cancelled', label: 'Canceladas' });

  const countOf = (key) => (key === 'all' ? items.length : items.filter((i) => i.status === key).length);
  const visibles = filter === 'all' ? items : items.filter((i) => i.status === filter);

  return (
    <View className="flex-1 bg-brand-surface pt-12">
      <View className="px-4 mb-3">
        <Text className="text-xl font-bold text-slate-900">
          {isAdmin ? 'Todas las solicitudes' : isGestor ? 'Solicitudes asignadas' : 'Mis solicitudes'}
        </Text>
        <Text className="text-xs text-slate-500">
          {isAdmin
            ? 'Solicitudes de todos los usuarios del sistema'
            : isGestor
            ? 'Solo las solicitudes asignadas a tu gestión'
            : 'Historial y estado de tus recolecciones'}
        </Text>

        {isGestor && (
          <SectionCard className="mt-3">
            <Text className="text-xs text-slate-700">
              Tienes {countOf('all')} solicitud(es) asignada(s): {countOf('pending')} por atender,{' '}
              {countOf('in_progress')} en proceso y {countOf('completed')} atendida(s).
            </Text>
          </SectionCard>
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3">
          <View className="flex-row gap-2">
            {tabs.map((t) => {
              const active = filter === t.key;
              return (
                <TouchableOpacity
                  key={t.key}
                  onPress={() => setFilter(t.key)}
                  className={`px-3.5 py-1.5 rounded-full ${
                    active ? 'bg-brand-primary' : 'bg-white border border-slate-200'
                  }`}
                >
                  <Text
                    className={`text-xs font-semibold ${
                      active ? 'text-white' : 'text-slate-700'
                    }`}
                  >
                    {t.label} ({countOf(t.key)})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={{ paddingHorizontal: 16 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={loadPickups} />}
      >
        {loadError ? (
          <SectionCard className="mb-3">
            <Text className="text-xs text-red-600">{loadError}</Text>
            <Text className="text-xs text-slate-500 mt-1">Desliza hacia abajo para reintentar.</Text>
          </SectionCard>
        ) : null}
        {visibles.length === 0 && !loadError ? (
          <SectionCard>
            <Text className="text-xs text-slate-500">
              {isGestor
                ? 'No tienes solicitudes asignadas en este filtro.'
                : 'No hay solicitudes para mostrar.'}
            </Text>
          </SectionCard>
        ) : (
          visibles.map((item) => (
            <TouchableOpacity
              key={item.id}
              onPress={() => navigation.navigate('PickupDetail', { pickupId: item.id })}
              className="bg-white rounded-2xl p-4 mb-3 border border-slate-100"
            >
              <View className="flex-row items-center justify-between">
                <Text className="text-sm font-bold text-slate-900">{item.code}</Text>
                <StatusBadge status={item.status} />
              </View>
              <Text className="text-xs text-slate-600 mt-1">
                {item.wasteLabel} · {item.zone}
              </Text>
              {(isAdmin || isGestor) && item.citizenName ? (
                <Text className="text-xs text-slate-500 mt-0.5">Ciudadano: {item.citizenName}</Text>
              ) : null}
              {isAdmin ? (
                <Text className="text-xs text-slate-500 mt-0.5">
                  Gestor: {item.managerName || 'Sin asignar'}
                </Text>
              ) : null}
              <Text className="text-xs text-slate-400 mt-1">{item.address}</Text>
              {isGestor && item.preferredDate ? (
                <Text className="text-xs text-slate-400 mt-0.5">
                  Fecha preferida: {item.preferredDate}
                  {item.timeSlot ? ` · ${item.timeSlot}` : ''}
                </Text>
              ) : null}
            </TouchableOpacity>
          ))
        )}
      </ScrollView>

      {!isGestor && (
        <View className="p-4 bg-white border-t border-slate-100">
          <TouchableOpacity
            onPress={() => navigation.navigate('CreatePickup')}
            className="py-3.5 rounded-xl bg-brand-primary items-center"
          >
            <Text className="text-white font-bold">Nueva solicitud</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

// Botón + campo de motivo para cancelar (el motivo es obligatorio)
function CancelarSolicitud({ disabled, onConfirm }) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState('');

  if (!abierto) {
    return (
      <TouchableOpacity
        disabled={disabled}
        onPress={() => setAbierto(true)}
        className="mt-2 py-2.5 rounded-xl border border-red-300 bg-white items-center"
      >
        <Text className="text-xs font-bold text-red-600">Cancelar solicitud</Text>
      </TouchableOpacity>
    );
  }

  const motivoValido = motivo.trim().length >= 3;
  return (
    <View className="mt-2">
      <TextInput
        value={motivo}
        onChangeText={setMotivo}
        placeholder="Motivo de la cancelación (obligatorio)"
        multiline
        className="bg-white border border-slate-300 rounded-xl px-3 py-2 text-sm"
      />
      <View className="flex-row gap-2 mt-2">
        <TouchableOpacity
          onPress={() => {
            setAbierto(false);
            setMotivo('');
          }}
          className="flex-1 py-2.5 rounded-xl border border-slate-300 bg-white items-center"
        >
          <Text className="text-xs font-bold text-slate-700">Volver</Text>
        </TouchableOpacity>
        <TouchableOpacity
          disabled={disabled || !motivoValido}
          onPress={() => onConfirm(motivo.trim())}
          className={`flex-1 py-2.5 rounded-xl items-center ${
            disabled || !motivoValido ? 'bg-red-300' : 'bg-red-600'
          }`}
        >
          <Text className="text-xs font-bold text-white">Confirmar cancelación</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function PickupDetailScreen({ route, navigation }) {
  const { pickupId } = route.params;
  const { user } = useAuth();
  const { isAdmin, isGestor } = getRoleInfo(user);

  const [pickup, setPickup] = useState(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const loadDetail = useCallback(async () => {
    try {
      const data = await pickupsApi.getById(pickupId);
      setPickup(data);
    } catch (err) {
      setLoadError(err.message);
    }
  }, [pickupId]);

  useEffect(() => {
    loadDetail();
  }, [loadDetail]);

  const { connected, lastLocation } = usePickupSocket({
    pickupId,
    routeId: pickup?.routeId,
    onEvent: (ev) => {
      if (ev.type === 'pickup:status_changed' && ev.payload?.pickupId === pickupId) {
        loadDetail();
      }
    },
  });

  // El gestor solo puede gestionar las solicitudes que le asignaron
  const esMia = isGestor && String(pickup?.gestorId ?? '') === String(user?.id ?? '');

  // Mientras la solicitud está en proceso, el gestor comparte su ubicación cada 10 s
  const { isTracking, lastSentAt, locationError } = useCollectorTracker({
    enabled: esMia && pickup?.status === 'in_progress',
    routeId: pickup?.routeId,
    activePickupId: pickup?.id,
  });

  async function handleChangeStatus(nextStatus, reason) {
    if (!pickup?.id || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      await pickupsApi.updateStatus(pickup.id, nextStatus, { reason });
      await loadDetail();
      mostrarAlerta('Estado actualizado', 'La solicitud cambió de estado correctamente.');
    } catch (err) {
      mostrarAlerta('Error al cambiar estado', err.message || 'No se pudo actualizar el estado.');
    } finally {
      setUpdatingStatus(false);
    }
  }

  if (!pickup) {
    return (
      <View className="flex-1 bg-brand-surface pt-14 px-4">
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text className="text-brand-primary font-semibold">&lt; Volver</Text>
        </TouchableOpacity>
        <Text className="mt-6 text-slate-500">{loadError || 'Cargando solicitud...'}</Text>
      </View>
    );
  }

  const liveCoords = lastLocation || pickup.collectorLocation;
  const abierta = pickup.status === 'pending' || pickup.status === 'in_progress';

  return (
    <ScrollView
      className="flex-1 bg-brand-surface px-4 pt-12"
      contentContainerStyle={{ paddingBottom: 36 }}
    >
      <TouchableOpacity onPress={() => navigation.goBack()} className="mb-4">
        <Text className="text-sm font-semibold text-brand-primary">&lt; Volver</Text>
      </TouchableOpacity>

      <SectionCard className="mb-4">
        <View className="flex-row items-center justify-between mb-2">
          <Text className="text-lg font-bold text-slate-900">{pickup.code}</Text>
          <StatusBadge status={pickup.status} />
        </View>
        <Text className="text-sm text-slate-700">Tipo de residuo: {pickup.wasteLabel}</Text>
        <Text className="text-sm text-slate-700 mt-1">Cantidad: {pickup.quantityRange}</Text>
        <Text className="text-sm text-slate-700 mt-1">Zona: {pickup.zone}</Text>
        <Text className="text-sm text-slate-700 mt-1">Dirección: {pickup.address}</Text>
        {pickup.reference ? (
          <Text className="text-sm text-slate-700 mt-1">Referencia: {pickup.reference}</Text>
        ) : null}
        {pickup.preferredDate ? (
          <Text className="text-sm text-slate-700 mt-1">
            Fecha preferida: {pickup.preferredDate}
            {pickup.timeSlot ? ` · ${pickup.timeSlot}` : ''}
          </Text>
        ) : null}
        {(isAdmin || isGestor) && pickup.citizenName ? (
          <Text className="text-sm text-slate-700 mt-1">Ciudadano: {pickup.citizenName}</Text>
        ) : null}
        <Text className="text-sm text-slate-700 mt-1">
          Gestor asignado: {pickup.managerName || 'Sin asignar'}
        </Text>
        {pickup.description ? (
          <Text className="text-sm text-slate-700 mt-1">Observaciones: {pickup.description}</Text>
        ) : null}
        <Text className="text-xs text-slate-400 mt-1">
          WS en vivo: {connected ? 'Conectado (10s)' : 'Reconectando...'}
        </Text>
      </SectionCard>

      {isAdmin && (
        <SectionCard className="mb-4">
          <Text className="text-sm font-bold text-slate-900 mb-2">Gestión de solicitud</Text>

          {abierta ? (
            <AsignarGestorPanel solicitud={pickup} onActualizado={loadDetail} />
          ) : (
            <Text className="text-xs text-slate-500">
              Esta solicitud ya está {pickup.status === 'completed' ? 'atendida' : 'cancelada'}.
            </Text>
          )}

          {abierta && (
            <Text className="text-xs font-bold text-slate-700 mt-4 mb-2">Cambiar estado:</Text>
          )}
          <View className="flex-row flex-wrap gap-2">
            {(abierta ? STATUS_ACTIONS : []).map((act) => {
              const active = pickup.status === act.key;
              return (
                <TouchableOpacity
                  key={act.key}
                  disabled={updatingStatus || active}
                  onPress={() => handleChangeStatus(act.key)}
                  className={`px-3 py-2 rounded-xl border ${
                    active ? 'bg-brand-mint border-brand-primary' : 'bg-white border-slate-300'
                  }`}
                >
                  <Text
                    className={`text-xs font-bold ${
                      active ? 'text-brand-primary' : 'text-slate-800'
                    }`}
                  >
                    {updatingStatus ? 'Actualizando...' : act.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          {abierta && (
            <CancelarSolicitud
              disabled={updatingStatus}
              onConfirm={(motivo) => handleChangeStatus('cancelled', motivo)}
            />
          )}
        </SectionCard>
      )}

      {isGestor && (
        <SectionCard className="mb-4">
          <Text className="text-sm font-bold text-slate-900 mb-2">Mi gestión</Text>

          {!esMia ? (
            <Text className="text-xs text-slate-500">
              Esta solicitud no está asignada a ti, solo puedes consultarla.
            </Text>
          ) : (
            <>
              {pickup.status === 'pending' && (
                <TouchableOpacity
                  disabled={updatingStatus}
                  onPress={() => handleChangeStatus('in_progress')}
                  className="py-3 rounded-xl bg-brand-primary items-center"
                >
                  <Text className="text-sm font-bold text-white">
                    {updatingStatus ? 'Actualizando...' : 'Aceptar y salir a recolectar'}
                  </Text>
                </TouchableOpacity>
              )}

              {pickup.status === 'in_progress' && (
                <>
                  <Text className="text-xs text-slate-600 mb-2">
                    {locationError
                      ? locationError
                      : isTracking
                      ? `Compartiendo tu ubicación cada 10 s${
                          lastSentAt ? ` (último envío ${new Date(lastSentAt).toLocaleTimeString()})` : ''
                        }`
                      : 'Conectando el seguimiento GPS...'}
                  </Text>
                  <TouchableOpacity
                    disabled={updatingStatus}
                    onPress={() => handleChangeStatus('completed')}
                    className="py-3 rounded-xl bg-emerald-600 items-center"
                  >
                    <Text className="text-sm font-bold text-white">
                      {updatingStatus ? 'Actualizando...' : 'Registrar recolección'}
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              {abierta && (
                <CancelarSolicitud
                  disabled={updatingStatus}
                  onConfirm={(motivo) => handleChangeStatus('cancelled', motivo)}
                />
              )}

              {!abierta && (
                <Text className="text-xs text-slate-500">
                  Esta solicitud ya está {pickup.status === 'completed' ? 'atendida' : 'cancelada'}.
                </Text>
              )}
            </>
          )}
        </SectionCard>
      )}

      {pickup.status === 'in_progress' && (
        <View className="h-44 rounded-2xl overflow-hidden mb-4 border border-slate-200">
          <MapboxCanvas
            points={[{ id: pickup.id, name: pickup.code, lat: pickup.lat, lng: pickup.lng }]}
            selectedPoint={{ id: pickup.id, name: pickup.code }}
            liveLocation={liveCoords}
          />
        </View>
      )}

      <SectionCard className="mb-8">
        <Text className="text-sm font-bold text-slate-900 mb-3">Historial de estados</Text>
        {(pickup.history || []).map((h, i) => (
          <View key={`${h.status}-${i}`} className="flex-row items-start mb-3">
            <View className="w-6 h-6 rounded-full bg-brand-mint items-center justify-center mr-3">
              <Text className="text-xs font-bold text-brand-primary">{i + 1}</Text>
            </View>
            <View className="flex-1">
              <Text className="text-sm font-bold text-slate-800">{h.label}</Text>
              <Text className="text-xs text-slate-500">{h.note}</Text>
            </View>
          </View>
        ))}
      </SectionCard>
    </ScrollView>
  );
}

export function CitizenHomeScreen({ navigation }) {
  const { user, logout, updateUserProfile } = useAuth();
  const [recientes, setRecientes] = useState([]);

  const cargarRecientes = useCallback(() => {
    pickupsApi
      .list({ userId: user?.id })
      .then((res) => setRecientes(res.items.slice(0, 3)))
      .catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    cargarRecientes();
  }, [cargarRecientes]);

  usePickupSocket({
    onEvent: (ev) => {
      if (ev.type === 'pickup:status_changed' || ev.type === 'pickup:created') cargarRecientes();
    },
  });

  async function cambiarZona(zona) {
    try {
      await updateUserProfile({ zona });
    } catch (err) {
      mostrarAlerta('No se pudo cambiar la zona', err.message);
    }
  }

  const displayName = user?.nombre || user?.name || 'Ciudadano';
  const displayEmail = user?.correo || user?.email || 'Sin correo';
  const currentZone = user?.zona || user?.zone || 'Pueblo Nuevo';

  return (
    <ScrollView
      className="flex-1 bg-brand-surface px-4 pt-12"
      contentContainerStyle={{ paddingBottom: 32 }}
    >
      <View className="flex-row items-center justify-between mb-4">
        <View>
          <Text className="text-xs text-slate-500">Buenaventura · Pacífico</Text>
          <Text className="text-xl font-bold text-slate-900">Hola, {displayName}</Text>
        </View>
        <TouchableOpacity
          onPress={logout}
          className="px-3 py-1.5 rounded-xl bg-white border border-slate-200"
        >
          <Text className="text-xs font-semibold text-slate-700">Cerrar sesión</Text>
        </TouchableOpacity>
      </View>

      <SectionCard className="mb-4 bg-brand-dark">
        <Text className="text-white font-bold text-base">Solicita tu recolección hoy</Text>
        <Text className="text-emerald-100 text-xs mt-1">
          Separa tus residuos y sigue el estado de tu recolección en tiempo real.
        </Text>
        <TouchableOpacity
          onPress={() => navigation.navigate('CreatePickup')}
          className="mt-4 py-3 rounded-xl bg-brand-lime items-center"
        >
          <Text className="text-brand-dark font-bold text-sm">Crear nueva solicitud</Text>
        </TouchableOpacity>
      </SectionCard>

      <SectionCard className="mb-4">
        <Text className="text-sm font-bold text-slate-900 mb-2">Tus últimas solicitudes</Text>
        {recientes.length === 0 && (
          <Text className="text-xs text-slate-500">Aún no tienes solicitudes.</Text>
        )}
        {recientes.map((p) => (
          <TouchableOpacity
            key={p.id}
            onPress={() => navigation.navigate('PickupDetail', { pickupId: p.id })}
            className="py-2 flex-row items-center justify-between"
          >
            <Text className="text-xs font-semibold text-slate-800">
              {p.code} · {p.wasteLabel}
            </Text>
            <StatusBadge status={p.status} />
          </TouchableOpacity>
        ))}
      </SectionCard>

      <SectionCard>
        <Text className="text-sm font-bold text-slate-900 mb-2">Mi perfil</Text>
        <Text className="text-xs text-slate-600">Correo: {displayEmail}</Text>
        <Text className="text-xs text-slate-600 mt-1">Zona: {currentZone}</Text>
        <View className="flex-row flex-wrap gap-2 mt-3">
          {['Pueblo Nuevo', 'Zona Centro', 'La Playita'].map((z) => (
            <TouchableOpacity
              key={z}
              onPress={() => cambiarZona(z)}
              className={`px-3 py-2 rounded-xl ${
                z === currentZone ? 'bg-brand-primary' : 'bg-brand-mint'
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  z === currentZone ? 'text-white' : 'text-brand-primary'
                }`}
              >
                {z}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </SectionCard>
    </ScrollView>
  );
}