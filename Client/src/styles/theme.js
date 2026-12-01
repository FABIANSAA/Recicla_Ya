import { StyleSheet } from 'react-native';

export const COLORS = {
  brandDark: '#0B3B24',
  brandPrimary: '#1E7E48',
  brandLime: '#A3D936',
  brandSurface: '#F4F6F4',
  brandCard: '#FFFFFF',
  brandMint: '#E6F4EC',
  textDark: '#0F172A',
  textMuted: '#64748B',
  border: '#E2E8F0',
  pendingBg: '#DBEAFE',
  pendingText: '#1D4ED8',
  processBg: '#FEF3C7',
  processText: '#B45309',
  doneBg: '#DCFCE7',
  doneText: '#15803D',
};

export const uiStyles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.brandSurface,
  },
  darkScreen: {
    flex: 1,
    backgroundColor: COLORS.brandDark,
    paddingHorizontal: 24,
    paddingVertical: 48,
    justifyContent: 'space-between',
  },
  card: {
    backgroundColor: COLORS.brandCard,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  darkCard: {
    backgroundColor: COLORS.brandDark,
    borderRadius: 16,
    padding: 16,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.textDark,
  },
  subtitle: {
    fontSize: 13,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  primaryBtn: {
    backgroundColor: COLORS.brandPrimary,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
  limeBtn: {
    backgroundColor: COLORS.brandLime,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  limeBtnText: {
    color: COLORS.brandDark,
    fontWeight: '700',
    fontSize: 15,
  },
  outlineLightBtn: {
    borderWidth: 1,
    borderColor: 'rgba(110, 231, 183, 0.5)',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  outlineLightBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 15,
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.textDark,
  },
  mintBox: {
    backgroundColor: COLORS.brandMint,
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 14,
    padding: 14,
  },
});