import type { Client } from '../services/api';

const NEAR_LIMIT_PERCENT = 80;

export interface ClientStatus {
  label: string;
  tone: 'ok' | 'warn' | 'off';
  /** Share of the limit used, 0-100. Null when the client has no limit. */
  percent: number | null;
}

export const getTotalUsage = (client: Client): number =>
  (client.usageLast30Days?.bytesUploaded ?? 0) + (client.usageLast30Days?.bytesDownloaded ?? 0);

export const getClientStatus = (client: Client, now: number): ClientStatus => {
  const used = getTotalUsage(client);
  const percent =
    client.limit == null ? null : client.limit === 0 ? 100 : Math.min(100, (used / client.limit) * 100);

  if (client.isActive) {
    return percent !== null && percent >= NEAR_LIMIT_PERCENT
      ? { label: 'Near limit', tone: 'warn', percent }
      : { label: 'Active', tone: 'ok', percent };
  }

  if (client.expiresOn && new Date(client.expiresOn).getTime() <= now) {
    return { label: 'Expired', tone: 'off', percent };
  }
  if (client.limit != null && used >= client.limit) {
    return { label: 'Limit reached', tone: 'warn', percent };
  }
  return { label: 'Inactive', tone: 'off', percent };
};
