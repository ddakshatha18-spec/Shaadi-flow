import React from 'react';
import { X } from 'lucide-react';
import { useAppState } from '../hooks/useAppState';

export function ToastHost() {
  const { toasts, dismissToast } = useAppState();
  if (toasts.length === 0) return null;

  return (
    <div className="sf-toast-wrap" role="status" aria-live="polite">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`sf-toast ${toast.kind === 'error' ? 'sf-toast--error' : ''}`}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}
        >
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label="Dismiss"
            style={{
              background: 'none',
              border: 'none',
              color: 'rgba(255,255,255,0.65)',
              padding: 0,
              display: 'inline-flex',
            }}
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
