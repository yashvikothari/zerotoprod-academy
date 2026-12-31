/**
 * Design tokens. These values MUST match `index.css`. `tests/a11y/contrast.test.ts`
 * checks both that they match and that every text/background pair meets WCAG AA.
 */
export const TRACK_ACCENT_KEYS = [
  'databases',
  'devops',
  'cloud-ops',
  'devsecops',
  'cloud-security',
  'sre',
] as const;

export interface ThemeTokens {
  bg: string;
  surface: string;
  'surface-2': string;
  border: string;
  'border-strong': string;
  text: string;
  'text-muted': string;
  accent: string;
  'on-accent': string;
  success: string;
  warning: string;
  danger: string;
  'track-databases': string;
  'track-devops': string;
  'track-cloud-ops': string;
  'track-devsecops': string;
  'track-cloud-security': string;
  'track-sre': string;
}

export const darkTokens: ThemeTokens = {
  bg: '#0B0F14',
  surface: '#121821',
  'surface-2': '#1A2230',
  border: '#2A3443',
  'border-strong': '#687A90',
  text: '#E6EDF3',
  'text-muted': '#9AA7B4',
  accent: '#4CC2FF',
  'on-accent': '#0B0F14',
  success: '#3FD07F',
  warning: '#F2C14E',
  danger: '#FF7B72',
  'track-databases': '#5CC8FF',
  'track-devops': '#B69CFF',
  'track-cloud-ops': '#4FD1C5',
  'track-devsecops': '#F6AD55',
  'track-cloud-security': '#FC8181',
  'track-sre': '#9AE66E',
};

export const lightTokens: ThemeTokens = {
  bg: '#FFFFFF',
  surface: '#F5F7FA',
  'surface-2': '#E9EDF2',
  border: '#D5DCE4',
  'border-strong': '#7A8696',
  text: '#0B0F14',
  'text-muted': '#4A5563',
  accent: '#0060A8',
  'on-accent': '#FFFFFF',
  success: '#17713E',
  warning: '#8A5A00',
  danger: '#B42318',
  'track-databases': '#005A9E',
  'track-devops': '#6B3FD4',
  'track-cloud-ops': '#00756B',
  'track-devsecops': '#9A4A00',
  'track-cloud-security': '#B42318',
  'track-sre': '#2F6B0E',
};

/** Tokens used as text (or meaningful icons) on bg / surface / surface-2. Must reach 4.5:1. */
export const TEXT_TOKENS: (keyof ThemeTokens)[] = [
  'text',
  'text-muted',
  'accent',
  'success',
  'warning',
  'danger',
  'track-databases',
  'track-devops',
  'track-cloud-ops',
  'track-devsecops',
  'track-cloud-security',
  'track-sre',
];

/** Tokens used for UI boundaries that identify a control (inputs, focus). Must reach 3:1. */
export const UI_BOUNDARY_TOKENS: (keyof ThemeTokens)[] = ['border-strong', 'accent'];

export const BACKGROUND_TOKENS: (keyof ThemeTokens)[] = ['bg', 'surface', 'surface-2'];

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m || !m[1]) throw new Error(`Invalid hex colour: ${hex}`);
  const n = parseInt(m[1], 16);
  return (
    0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255)
  );
}

export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [relativeLuminance(a), relativeLuminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}
