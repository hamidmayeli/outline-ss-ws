import React, { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { api, ApiError } from '../services/api';
import type { Client, CreateClientRequest, UpdateClientRequest } from '../services/api';
import { formatBytes, parseBytes } from '../utils/formatBytes';
import { Dialog } from './Dialog';

interface ClientModalProps {
  client: Client | null;
  onClose: (saved: boolean) => void;
}

export const ClientModal: React.FC<ClientModalProps> = ({ client, onClose }) => {
  const [name, setName] = useState(client?.name || '');
  const initialLimit = client?.limit != null ? formatBytes(client.limit) : '';
  const [limitInput, setLimitInput] = useState(initialLimit);
  const [expiresOn, setExpiresOn] = useState(client?.expiresOn?.slice(0, 10) || '');
  const [isSingleConnection, setIsSingleConnection] = useState(client?.isSingleConnection ?? false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { token } = useAuth();

  const isEdit = !!client;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    setError('');
    setLoading(true);

    // The field shows a rounded value, so keep the stored limit unless it was edited.
    const parsedLimit = limitInput === initialLimit ? (client?.limit ?? null) : parseBytes(limitInput);
    if (parsedLimit === undefined) {
      setError('Enter the limit as a number and a unit, like 500 MB or 5 GB.');
      setLoading(false);
      return;
    }

    try {
      if (isEdit) {
        const request: UpdateClientRequest = {
          name,
          limit: parsedLimit,
          expiresOn: expiresOn ? `${expiresOn}T00:00:00.000Z` : null,
          isSingleConnection,
        };
        await api.updateClient(client.id, request);
      } else {
        const request: CreateClientRequest = {
          name,
          limit: parsedLimit,
          expiresOn: expiresOn ? `${expiresOn}T00:00:00.000Z` : null,
          isSingleConnection,
        };
        await api.createClient(request);
      }
      onClose(true);
    } catch (err) {
      if (err instanceof ApiError && err.status < 500) {
        setError(`The client could not be saved: ${err.message || `error ${err.status}`}`);
      } else if (err instanceof ApiError) {
        setError('The client could not be saved because of a server error. Try again in a moment.');
      } else {
        setError('The client could not be saved. Check your connection and try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog title={isEdit ? 'Edit client' : 'Add client'} onClose={() => onClose(false)} busy={loading}>
      <form onSubmit={handleSubmit} className="form">
        {error && <p className="banner" role="alert">{error}</p>}

        <div className="field">
          <label htmlFor="name">Client name</label>
          <input
            type="text"
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            disabled={loading}
            data-autofocus
          />
        </div>

        <div className="field">
          <label htmlFor="limit">Data limit</label>
          <input
            type="text"
            id="limit"
            value={limitInput}
            onChange={(e) => setLimitInput(e.target.value)}
            disabled={loading}
            placeholder="5 GB"
            aria-describedby="limit-hint"
          />
          <span id="limit-hint" className="hint">For any 30 days. Leave empty for no limit.</span>
        </div>

        <div className="field">
          <label htmlFor="expiresOn">Expires on</label>
          <input
            type="date"
            id="expiresOn"
            value={expiresOn}
            onChange={(e) => setExpiresOn(e.target.value)}
            disabled={loading}
          />
        </div>

        <div className="check">
          <input
            type="checkbox"
            id="singleConnection"
            checked={isSingleConnection}
            onChange={(e) => setIsSingleConnection(e.target.checked)}
            disabled={loading}
            aria-describedby="single-hint"
          />
          <div>
            <label htmlFor="singleConnection">Single connection</label>
            <span id="single-hint" className="hint">
              Makes a new secret each time the link is opened, so only the latest device stays connected.
            </span>
          </div>
        </div>

        {client && (
          <details className="details">
            <summary>Connection details</summary>
            <dl>
              <dt>ID</dt>
              <dd><code>{client.id}</code></dd>
            </dl>
          </details>
        )}

        <div className="dialog-actions">
          <button type="button" className="btn" onClick={() => onClose(false)} disabled={loading}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>
    </Dialog>
  );
};
