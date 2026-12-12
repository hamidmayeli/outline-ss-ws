import React, { useState, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import type { Client } from '../services/api';
import { formatBytes } from '../utils/formatBytes';
import { getTotalUsage } from '../utils/clientStatus';
import { formatDate } from '../utils/formatDate';
import { hostPrefix } from '../utils/host';
import { Dialog } from './Dialog';

interface ClientConfigModalProps {
  client: Client;
  onClose: () => void;
}

export const ClientConfigModal: React.FC<ClientConfigModalProps> = ({ client, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [qrCopied, setQrCopied] = useState(false);
  const [copyError, setCopyError] = useState('');
  const qrRef = useRef<HTMLDivElement>(null);

  const configUrl = `ssconf://${window.location.host}/api/v1/config/${client.id}#${hostPrefix}-${client.name}`;

  const handleCopy = async () => {
    setCopyError('');
    try {
      await navigator.clipboard.writeText(configUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyError('Copying is blocked by the browser. Select the link above and copy it.');
    }
  };

  const handleCopyQR = async () => {
    setCopyError('');
    try {
      const svg = qrRef.current?.querySelector('svg');
      if (!svg) return;

      const img = new Image();
      img.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
      await img.decode();

      const canvas = document.createElement('canvas');
      canvas.width = 600;
      canvas.height = 600;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas is unavailable');
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, 600, 600);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, 0, 0, 600, 600);

      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
      if (!blob) throw new Error('The QR code could not be drawn');
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
      setQrCopied(true);
      setTimeout(() => setQrCopied(false), 2000);
    } catch {
      setCopyError('The browser could not copy the QR image. Take a screenshot instead.');
    }
  };

  return (
    <Dialog title={`Share access: ${client.name}`} onClose={onClose}>
      <div className="qr" ref={qrRef}>
        <QRCodeSVG value={configUrl} size={200} level="M" marginSize={2} title={`QR code for ${client.name}`} />
      </div>
      <p className="muted">
        Scan this in the Outline app, or send the link. Anyone who has it can use this connection.
      </p>
      <code className="config-url">{configUrl}</code>
      {copyError && <p className="banner" role="alert">{copyError}</p>}
      <div className="share-actions">
        <button type="button" className="btn btn-primary" onClick={handleCopy} data-autofocus>
          {copied ? 'Copied' : 'Copy link'}
        </button>
        <button type="button" className="btn" onClick={handleCopyQR}>
          {qrCopied ? 'Copied' : 'Copy QR'}
        </button>
      </div>
      <dl className="facts">
        <dt>Data used</dt>
        <dd>
          {formatBytes(getTotalUsage(client))}
          {client.limit != null ? ` of ${formatBytes(client.limit)}` : ', no limit'}
        </dd>
        <dt>Devices</dt>
        <dd>{client.isSingleConnection ? 'One at a time' : 'Any number'}</dd>
        <dt>Expires</dt>
        <dd>{client.expiresOn ? formatDate(client.expiresOn) : 'Never'}</dd>
      </dl>
    </Dialog>
  );
};
