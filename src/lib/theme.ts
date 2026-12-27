// Dark grey look across the whole app (requirement 6).
export const colors = {
  background: '#1C1C1E',
  surface: '#2C2C2E',
  surfaceHigh: '#3A3A3C',
  border: '#48484A',
  text: '#F2F2F7',
  textMuted: '#AEAEB2',
  textFaint: '#8E8E93',
  accent: '#FF7A45',
  accentText: '#1C1C1E',
  danger: '#FF453A',
  success: '#32D74B',
} as const;

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 } as const;
