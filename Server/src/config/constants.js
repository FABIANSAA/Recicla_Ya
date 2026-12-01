const PICKUP_STATUSES = {
  PENDING: 'pending',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
};

const VALID_TRANSITIONS = {
  pending: ['in_progress', 'cancelled'],
  in_progress: ['completed', 'pending'],
  completed: [],
  cancelled: [],
};

const ZONES = [
  { id: 'pueblo-nuevo', name: 'Pueblo Nuevo', city: 'Buenaventura' },
  { id: 'zona-centro', name: 'Zona Centro', city: 'Buenaventura' },
  { id: 'la-playita', name: 'La Playita', city: 'Buenaventura' },
];

const WASTE_TYPES = {
  recyclable: {
    id: 'recyclable',
    label: 'Reciclable',
    subtitle: 'Plástico, vidrio, papel, cartón y metal',
    tips: [
      'Enjuaga los envases antes de entregarlos',
      'Aplasta botellas y cajas para ahorrar espacio',
      'Mantén el papel y el cartón secos',
    ],
  },
  organic: {
    id: 'organic',
    label: 'Orgánico',
    subtitle: 'Restos de comida, cáscaras y residuos de jardín',
    tips: [
      'Usa una bolsa biodegradable o compostable',
      'Escurre los líquidos antes de empacar',
      'Entrégalo el mismo día para evitar olores',
    ],
  },
  non_recyclable: {
    id: 'non_recyclable',
    label: 'No aprovechable',
    subtitle: 'Residuos que no se pueden reciclar',
    tips: [
      'Usa una bolsa negra bien cerrada',
      'No lo mezcles con reciclables ni orgánicos',
      'Separa los objetos cortopunzantes',
    ],
  },
};

const QUANTITY_LEVELS = {
  low: { id: 'low', label: 'Poca', rangeLabel: 'Hasta 1 bolsa pequeña (<= 2 kg)', estimatedKg: 2 },
  medium: { id: 'medium', label: 'Media', rangeLabel: '2 a 3 bolsas (<= 8 kg)', estimatedKg: 7 },
  high: { id: 'high', label: 'Bastante', rangeLabel: '4 bolsas o más (>= 20 kg o más)', estimatedKg: 22 },
};

module.exports = {
  PICKUP_STATUSES,
  VALID_TRANSITIONS,
  ZONES,
  WASTE_TYPES,
  QUANTITY_LEVELS,
};
