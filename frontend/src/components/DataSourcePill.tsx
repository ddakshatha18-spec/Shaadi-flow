import React from 'react';
import { RefreshCw } from 'lucide-react';
import { useAppState } from '../hooks/useAppState';
import { useDevMode } from '../utils/devMode';

export function DataSourcePill({ showRefresh = false }: { showRefresh?: boolean }) {
  const { dataSource, backendOnline, backendLoading, refreshFromBackend } = useAppState();
  const isDev = useDevMode();

  const label = backendLoading
    ? 'Loading...'
    : dataSource === 'backend'
    ? 'Live'
    : isDev
    ? backendOnline
      ? 'Demo data (DB empty)'
      : 'Demo data (API offline)'
    : 'Demo data';

  return (
    <span
      className="sf-source-pill"
      title={
        dataSource === 'backend'
          ? 'Connected to live guest records'
          : 'Using built-in demo data until your guest list is loaded'
      }
    >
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
          title="Refresh guest list"
          aria-label="Refresh guest list"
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
