import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { COLORS } from '../styles/theme';

export function MapboxCanvas({
  points = [],
  selectedPoint,
  onSelectPoint,
  liveLocation,
}) {
  return (
    <View style={styles.mapContainer}>
      <View style={[styles.block, { top: 24, left: 20, width: 96, height: 84 }]} />
      <View style={[styles.block, { top: 76, right: 24, width: 112, height: 72 }]} />
      <View style={[styles.block, { bottom: 60, left: 40, width: 120, height: 80 }]} />

      <View style={styles.chipsWrap}>
        {points.map((pt) => {
          const isSelected = selectedPoint?.id === pt.id;
          return (
            <TouchableOpacity
              key={pt.id}
              onPress={() => onSelectPoint && onSelectPoint(pt)}
              style={[styles.chip, isSelected && styles.chipSelected]}
            >
              <View style={[styles.dot, isSelected && styles.dotSelected]} />
              <Text style={[styles.chipText, isSelected && styles.chipTextSelected]}>
                {pt.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {liveLocation && (
        <View style={styles.liveBadge}>
          <Text style={styles.liveText}>
            Recolector en vivo: {liveLocation.lat.toFixed(4)}, {liveLocation.lng.toFixed(4)}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  mapContainer: {
    flex: 1,
    backgroundColor: '#DCE8DF',
    padding: 16,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  block: {
    position: 'absolute',
    borderRadius: 8,
    backgroundColor: '#C9DEC9',
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    zIndex: 10,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: 'rgba(30, 126, 72, 0.35)',
  },
  chipSelected: {
    backgroundColor: COLORS.brandPrimary,
    borderColor: COLORS.brandDark,
  },
  dot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.brandPrimary,
    marginRight: 6,
  },
  dotSelected: {
    backgroundColor: COLORS.brandLime,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1E293B',
  },
  chipTextSelected: {
    color: '#FFFFFF',
  },
  liveBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#FCD34D',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    zIndex: 10,
  },
  liveText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#78350F',
  },
});