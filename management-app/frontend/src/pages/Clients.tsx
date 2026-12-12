import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../services/api';
import type { Client } from '../services/api';
import { ClientModal } from '../components/ClientModal';
import { ClientConfigModal } from '../components/ClientConfigModal';
import { Icon } from '../components/Icon';
import { Segmented } from '../components/Segmented';
import { useConfirm } from '../contexts/ConfirmContext';
import { getClientStatus, getTotalUsage } from '../utils/clientStatus';
import { formatBytes } from '../utils/formatBytes';
import { formatDate } from '../utils/formatDate';
import { hostPrefix } from '../utils/host';
import './Clients.css';

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'near', label: 'Near limit' },
  { value: 'inactive', label: 'Inactive' },
] as const;

type Filter = (typeof FILTERS)[number]['value'];
type Sort = 'name' | 'name-desc' | 'usage-desc' | 'usage';

const SORTERS: Record<Sort, (a: Client, b: Client) => number> = {
  name: (a, b) => a.name.localeCompare(b.name),
  'name-desc': (a, b) => b.name.localeCompare(a.name),
  'usage-desc': (a, b) => getTotalUsage(b) - getTotalUsage(a),
  usage: (a, b) => getTotalUsage(a) - getTotalUsage(b),
};

const sumUsage = (clients: Client[], key: 'bytesUploaded' | 'bytesDownloaded') =>
  clients.reduce((sum, client) => sum + (client.usageLast30Days?.[key] ?? 0), 0);

export const Clients: React.FC = () => {
  // Null until the first successful load, so a failure is never shown as an empty list.
  const [clients, setClients] = useState<Client[] | null>(null);
  const [loadedAt, setLoadedAt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<Sort>('name');
  const [showModal, setShowModal] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [sharedClient, setSharedClient] = useState<Client | null>(null);
  const confirm = useConfirm();

  const loadClients = useCallback(
    () =>
      api
        .getClients()
        .then((data) => {
          setClients(data);
          setLoadedAt(Date.now());
          setError('');
        })
        .catch((err: unknown) => {
          setError(err instanceof Error ? err.message : 'Clients could not be loaded');
        })
        .finally(() => setLoading(false)),
    []
  );

  useEffect(() => {
    loadClients();
  }, [loadClients]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await loadClients();
    setRefreshing(false);
  };

  const openForm = (client: Client | null) => {
    setEditingClient(client);
    setShowModal(true);
  };

  const handleModalClose = async (saved: boolean) => {
    setShowModal(false);
    setEditingClient(null);
    if (saved) {
      await loadClients();
    }
  };

  const handleDelete = async (client: Client) => {
    const approved = await confirm({
      title: `Delete ${client.name}?`,
      message: 'They will lose access, and the link and QR code will stop working. You can’t undo this.',
      confirmLabel: 'Delete client',
      cancelLabel: 'Keep client',
    });

    if (!approved) return;

    try {
      await api.deleteClient(client.id);
      await loadClients();
    } catch (err) {
      setError(err instanceof Error ? err.message : `${client.name} could not be deleted`);
    }
  };

  if (loading) {
    return (
      <div className="state" role="status">
        <div className="spinner" />
        <p>Loading clients…</p>
      </div>
    );
  }

  if (!clients) {
    return (
      <div className="state">
        <p className="banner" role="alert">{error}</p>
        <button type="button" className="btn" onClick={handleRefresh} disabled={refreshing}>
          Try again
        </button>
      </div>
    );
  }

  const uploaded = sumUsage(clients, 'bytesUploaded');
  const downloaded = sumUsage(clients, 'bytesDownloaded');
  const activeCount = clients.filter((client) => client.isActive).length;
  const search = query.trim().toLowerCase();

  const visible = clients
    .map((client) => ({ client, status: getClientStatus(client, loadedAt) }))
    .filter(({ client, status }) => {
      if (!client.name.toLowerCase().includes(search)) return false;
      if (filter === 'active') return client.isActive;
      if (filter === 'inactive') return !client.isActive;
      if (filter === 'near') return client.isActive && status.tone === 'warn';
      return true;
    })
    .sort((a, b) => SORTERS[sort](a.client, b.client));

  return (
    <div className="page">
      <div className="clients-header">
        <div>
          <h1>
            {activeCount} active {activeCount === 1 ? 'client' : 'clients'} on {hostPrefix}
          </h1>
          <p className="muted">
            {formatBytes(uploaded + downloaded)} used in the last 30 days: {formatBytes(uploaded)} up,{' '}
            {formatBytes(downloaded)} down
          </p>
        </div>
        <div className="clients-header-actions">
          <button
            type="button"
            className="btn-icon"
            onClick={handleRefresh}
            disabled={refreshing}
            aria-label="Refresh"
            title="Refresh"
          >
            <Icon name="refresh" />
          </button>
          <button type="button" className="btn btn-primary" onClick={() => openForm(null)}>
            <Icon name="plus" />
            Add client
          </button>
        </div>
      </div>

      {error && <p className="banner" role="alert">{error}</p>}

      {clients.length === 0 ? (
        <div className="panel state">
          <p>No clients yet. Add one to get a link and QR code to share.</p>
        </div>
      ) : (
        <>
          <div className="toolbar">
            <label className="search">
              <Icon name="search" size={18} />
              <input
                type="search"
                aria-label="Search clients by name"
                placeholder="Search clients"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <select
              className="select"
              aria-label="Sort clients"
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
            >
              <option value="name">Name, A to Z</option>
              <option value="name-desc">Name, Z to A</option>
              <option value="usage-desc">Most data used</option>
              <option value="usage">Least data used</option>
            </select>
            <Segmented label="Filter clients" options={FILTERS} value={filter} onChange={setFilter} />
          </div>

          {visible.length === 0 ? (
            <div className="state">
              <p>No clients match.</p>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setQuery('');
                  setFilter('all');
                }}
              >
                Show all clients
              </button>
            </div>
          ) : (
            <div className="client-grid">
              {visible.map(({ client, status }) => (
                <article key={client.id} className="panel client-card" aria-label={client.name}>
                  <div className="client-top">
                    <span className="client-initial" aria-hidden="true">
                      {[...client.name][0]?.toUpperCase()}
                    </span>
                    <div>
                      <h2 className={client.isActive ? '' : 'muted'}>{client.name}</h2>
                      <span className={`client-status ${status.tone}`}>{status.label}</span>
                    </div>
                  </div>

                  <div className="client-usage">
                    <p>
                      <strong>{formatBytes(getTotalUsage(client))}</strong>{' '}
                      <span className="muted">
                        {client.limit != null ? `of ${formatBytes(client.limit)}` : 'no limit'}
                      </span>
                    </p>
                    <div className={status.percent === null ? 'meter meter-none' : 'meter'} aria-hidden="true">
                      <div className={status.tone} style={{ width: `${status.percent ?? 0}%` }} />
                    </div>
                    <p className="client-meta">
                      <span>↑ {formatBytes(client.usageLast30Days?.bytesUploaded ?? 0)}</span>
                      <span>↓ {formatBytes(client.usageLast30Days?.bytesDownloaded ?? 0)}</span>
                    </p>
                    <p className="client-meta">
                      <span>{client.expiresOn ? `Expires ${formatDate(client.expiresOn)}` : 'Never expires'}</span>
                      {client.isSingleConnection && (
                        <span className="single-conn-badge" title="Only one device can connect at a time">
                          <Icon name="device" size={15} />
                          One device
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="client-actions">
                    <button
                      type="button"
                      className="btn btn-soft"
                      onClick={() => setSharedClient(client)}
                      aria-label={`Share access for ${client.name}`}
                    >
                      <Icon name="share" size={18} />
                      Share
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => openForm(client)}
                      aria-label={`Edit ${client.name}`}
                      title="Edit"
                    >
                      <Icon name="edit" />
                    </button>
                    <button
                      type="button"
                      className="btn-icon"
                      onClick={() => handleDelete(client)}
                      aria-label={`Delete ${client.name}`}
                      title="Delete"
                    >
                      <Icon name="trash" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {showModal && <ClientModal client={editingClient} onClose={handleModalClose} />}
      {sharedClient && <ClientConfigModal client={sharedClient} onClose={() => setSharedClient(null)} />}
    </div>
  );
};
