import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, uiStyles } from '../styles/theme';

export function StatusBadge({ status }) {
  const map = {
    pending: { label: 'Pendiente', bg: COLORS.pendingBg, text: COLORS.pendingText },
    in_progress: { label: 'En proceso', bg: COLORS.processBg, text: COLORS.processText },
    completed: { label: 'Atendida', bg: COLORS.doneBg, text: COLORS.doneText },
    cancelled: { label: 'Cancelada', bg: '#E2E8F0', text: '#334155' },
  };
  const cfg = map[status] || map.pending;

  return (
    <View style={[styles.badge, { backgroundColor: cfg.bg }]}>
      <Text style={[styles.badgeText, { color: cfg.text }]}>{cfg.label}</Text>
    </View>
  );
}

export function StepIndicator({ currentStep }) {
  return (
    <View style={styles.stepsRow}>
      {[1, 2, 3].map((step, idx) => {
        const active = step <= currentStep;
        return (
          <React.Fragment key={step}>
            <View style={[styles.stepCircle, active && styles.stepCircleActive]}>
              <Text style={[styles.stepNum, active && styles.stepNumActive]}>{step}</Text>
            </View>
            {idx < 2 && (
              <View style={[styles.stepLine, step < currentStep && styles.stepLineActive]} />
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
}

export function SectionCard({ children, style }) {
  return <View style={[uiStyles.card, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  stepsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 12,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircleActive: {
    backgroundColor: COLORS.brandPrimary,
  },
  stepNum: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  stepNumActive: {
    color: '#FFFFFF',
  },
  stepLine: {
    flex: 1,
    height: 4,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 8,
    borderRadius: 2,
  },
  stepLineActive: {
    backgroundColor: COLORS.brandPrimary,
  },
});