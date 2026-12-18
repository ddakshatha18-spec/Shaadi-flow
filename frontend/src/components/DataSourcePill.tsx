import React from 'react';
import { RefreshCw } from 'lucide-react';
import { useAppState } from '../hooks/useAppState';

export function DataSourcePill({ showRefresh = false }: { showRefresh?: boolean }) {
  const { dataSource, backendOnline, backendLoading, refreshFromBackend } = useAppState();

  const label = backendLoading
    ? 'Checking API...'
    : dataSource === 'backend'
    ? 'Live FastAPI backend'
    : backendOnline
    ? 'Sample preview (DB empty)'
    : 'Sample preview (API offline)';

  return (
    <span className="sf-source-pill" title="Shows whether displayed guest/seating records come from FastAPI or local preview data">
      <span
        className={`sf-source-dot ${
          dataSource === 'backend' ? 'sf-source-dot--live' : 'sf-source-dot--mock'
        }`}
      />
      <span>{label}</span>
      {showRefresh && (
        <button
          type="button"
          onClick={() => void refreshFromBackend()}
          disabled={backendLoading}
          title="Reconnect / refresh from backend"
          style={{
            background: 'none',
            border: 'none',
            padding: 0,
            marginLeft: 2,
            color: 'var(--text-muted)',
            display: 'inline-flex',
          }}
        >
          <RefreshCw size={12} />
        </button>
      )}
    </span>
  );
}
