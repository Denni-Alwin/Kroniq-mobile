export const Colors = {
  // Backgrounds — dark theme matching web sidebar (#16181E system)
  bg: '#0E0F13',           // deepest background (below all surfaces)
  surface: '#16181E',       // primary card / panel surface (web sidebar bg)
  surface2: '#1F2129',      // elevated surface (web status-card bg)
  surfaceDark: '#2A2D36',   // highest elevation / active-item highlight

  // Primary CTA / active state (purple — unchanged from web)
  accent: '#6C4CF1',
  accentDim: 'rgba(108,76,241,0.18)',
  accentDark: '#5538D6',

  // Lime brand mark (logo K, center-nav icon)
  lime: '#C8F24E',
  limeDim: 'rgba(200,242,78,0.12)',

  // Text — from web sidebar text tokens
  text: '#EDEEF0',          // primary   (#EDEEF0 user profile name)
  text2: '#C5C7CE',         // secondary (nav item labels)
  text3: '#7C7F89',         // tertiary  (meta / sub-labels)
  textMono: '#6F727C',      // JetBrains Mono timestamps, SKUs

  // Borders / dividers
  border: '#2A2D36',
  borderStrong: '#33363F',

  // Semantic status — brighter variants that read on dark bg
  red: '#E5484D',
  redBg: 'rgba(229,72,77,0.14)',
  green: '#1F9D6B',
  greenBg: 'rgba(31,157,107,0.14)',
  yellow: '#E5A23B',
  yellowBg: 'rgba(229,162,59,0.14)',
  blue: '#4D8FE8',
  blueBg: 'rgba(77,143,232,0.14)',
  purple: '#6C4CF1',
  purpleBg: 'rgba(108,76,241,0.18)',

  // Shadow
  shadow: 'rgba(0,0,0,0.32)',
};

export const DEFAULT_SERVER_URL = 'http://localhost:5000';
