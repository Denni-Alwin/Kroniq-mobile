import React from 'react';
import Svg, { Path, Circle } from 'react-native-svg';

export type IconName =
  | 'home' | 'home-outline'
  | 'list' | 'list-outline'
  | 'chatbox-outline' | 'chatbubble-ellipses-outline'
  | 'cube' | 'cube-outline'
  | 'time' | 'time-outline'
  | 'arrow-forward'
  | 'flash-outline'
  | 'business-outline'
  | 'search-outline'
  | 'add'
  | 'close' | 'close-circle'
  | 'ellipse-outline'
  | 'checkmark-circle' | 'checkmark-circle-outline'
  | 'alert-circle'
  | 'log-out-outline'
  | 'location-outline'
  | 'eye' | 'eye-off';

// Heroicons 2.0 outline paths — 24×24 viewBox, strokeWidth 1.5
const PATHS: Record<string, string[]> = {
  'home': [
    'M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25',
  ],
  'list': [
    'M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5',
  ],
  'chatbox-outline': [
    'M2.25 12.76c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 01.778-.332 48.294 48.294 0 005.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z',
  ],
  'cube': [
    'M21 7.5l-9-5.25L3 7.5m18 0l-9 5.25m9-5.25v9l-9 5.25M3 7.5l9 5.25M3 7.5v9l9 5.25m0-9v9',
  ],
  'time': [
    'M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z',
  ],
  'arrow-forward': [
    'M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3',
  ],
  'flash-outline': [
    'M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z',
  ],
  'business-outline': [
    'M3.75 21h16.5M4.5 3h15M5.25 3v18m13.5-18v18M9 6.75h1.5m-1.5 3h1.5m-1.5 3h1.5m3-6H15m-1.5 3H15m-1.5 3H15M9 21v-3.375c0-.621.504-1.125 1.125-1.125h3.75c.621 0 1.125.504 1.125 1.125V21',
  ],
  'search-outline': [
    'M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 15.803a7.5 7.5 0 0010.607 10.607z',
  ],
  'add': [
    'M12 4.5v15m7.5-7.5h-15',
  ],
  'close': [
    'M6 18L18 6M6 6l12 12',
  ],
  'close-circle': [
    'M9.75 9.75l4.5 4.5m0-4.5l-4.5 4.5M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  ],
  'ellipse-outline': [
    'M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  ],
  'checkmark-circle-outline': [
    'M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
  ],
  'alert-circle': [
    'M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z',
  ],
  'log-out-outline': [
    'M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75',
  ],
  'location-outline': [
    'M15 10.5a3 3 0 11-6 0 3 3 0 016 0z',
    'M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z',
  ],
  'eye': [
    'M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z',
    'M15 12a3 3 0 11-6 0 3 3 0 016 0z',
  ],
  'eye-off': [
    'M3.98 8.223A10.477 10.477 0 001.934 12C3.226 16.338 7.244 19.5 12 19.5c.993 0 1.953-.138 2.863-.395M6.228 6.228A10.45 10.45 0 0112 4.5c4.756 0 8.773 3.162 10.065 7.498a10.523 10.523 0 01-4.293 5.774M6.228 6.228L3 3m3.228 3.228l3.65 3.65m7.894 7.894L21 21m-3.228-3.228l-3.65-3.65m0 0a3 3 0 10-4.243-4.243m4.242 4.242L9.88 9.88',
  ],
};

// Aliases — focused/unfocused tabs share the same path, color drives the difference
PATHS['home-outline']                 = PATHS['home'];
PATHS['list-outline']                 = PATHS['list'];
PATHS['chatbubble-ellipses-outline']  = PATHS['chatbox-outline'];
PATHS['cube-outline']                 = PATHS['cube'];
PATHS['time-outline']                 = PATHS['time'];

export function AppIcon({
  name,
  size = 20,
  color,
}: {
  name: IconName;
  size?: number;
  color: string;
}) {
  // Filled checkmark circle: solid circle + white tick
  if (name === 'checkmark-circle') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24">
        <Circle cx="12" cy="12" r="9" fill={color} />
        <Path
          d="M9 12.75L11.25 15 15 9.75"
          stroke="#FFFFFF"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    );
  }

  const paths = PATHS[name] ?? PATHS['ellipse-outline'];

  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {paths.map((d, i) => (
        <Path
          key={i}
          d={d}
          stroke={color}
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}
