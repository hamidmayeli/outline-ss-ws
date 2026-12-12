const SIZES = ['B', 'KB', 'MB', 'GB', 'TB'];

export const formatBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes < 1) return '0 B';
  let value = bytes;
  let unit = 0;
  while (unit < SIZES.length - 1 && Number(value.toFixed(1)) >= 1024) {
    value /= 1024;
    unit += 1;
  }
  return `${Number(value.toFixed(1))} ${SIZES[unit]}`;
};

/** Returns null for an empty value and undefined when the text can't be read as a size. */
export const parseBytes = (text: string): number | null | undefined => {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const match = trimmed.match(/^(\d+(?:\.\d+)?)\s*([KMGT]?)B?$/i);
  if (!match) return undefined;

  const power = ['', 'K', 'M', 'G', 'T'].indexOf(match[2].toUpperCase());
  return Math.round(Number(match[1]) * 1024 ** power);
};
