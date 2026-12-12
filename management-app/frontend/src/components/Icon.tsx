import React from 'react';

const PATHS = {
  share: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM21 14v.01M21 18v3h-4',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13',
  plus: 'M12 5v14M5 12h14',
  close: 'M6 6l12 12M18 6L6 18',
  search: 'M4.5 11a6.5 6.5 0 1 0 13 0a6.5 6.5 0 1 0-13 0M16 16l4.5 4.5',
  theme: 'M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z',
  logout: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9',
  clients: 'M5.5 8a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M3 20c0-4 2.5-6 6-6s6 2 6 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .8 3 2.7 3 5.5',
  usage: 'M5 20v-9M11 20V4M17 20v-6M3 20h18',
  refresh: 'M20 11a8 8 0 1 0-2.3 6.7M20 5v6h-6',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  options: 'M4 8h9M19 8h1M13 8a3 3 0 1 0 6 0a3 3 0 1 0-6 0M4 16h1M11 16h9M5 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  device: 'M8 3h8v18H8zM11 18h2',
} as const;

export type IconName = keyof typeof PATHS;

export const Icon: React.FC<{ name: IconName; size?: number }> = ({ name, size = 20 }) => (
  <svg
    aria-hidden="true"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={name === 'more' ? 3 : 1.8}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d={PATHS[name]} />
  </svg>
);
