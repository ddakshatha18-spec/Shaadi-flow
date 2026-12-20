import React from 'react';
import { Link, Outlet, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useAppState } from '../hooks/useAppState';

export function FamilyLayout() {
  const { user, weddings, logout } = useAppState();
  const navigate = useNavigate();

  const wedding =
    weddings.find((w) => w.code.toUpperCase() === user?.weddingCode?.toUpperCase()) ??
    weddings[0];

  const handleExit = () => {
    logout();
    navigate('/auth?mode=login&role=family');
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--ivory)', display: 'flex', flexDirection: 'column' }}>
      <header
        style={{
          height: 58,
          background: 'var(--plum)',
          color: '#FFFFFF',
          padding: '0 32px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
          position: 'sticky',
          top: 0,
          zIndex: 40,
        }}
      >
        <Link to="/family">
          <BrandMark size={19} />
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <span
            style={{
              fontSize: 13,
              color: 'rgba(255,255,255,0.85)',
              fontWeight: 500,
              whiteSpace: 'nowrap',
            }}
          >
            {user?.familyName || 'Mehra family'} · {wedding.coupleNames}
          </span>
          <button
            type="button"
            onClick={handleExit}
            title="Sign out"
            style={{
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.16)',
              color: 'rgba(255,255,255,0.88)',
              borderRadius: '999px',
              padding: '5px 12px',
              fontSize: 12,
              fontWeight: 500,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <LogOut size={13} />
            <span>Exit</span>
          </button>
        </div>
      </header>

      <div style={{ flex: 1 }}>
        <Outlet context={{ wedding }} />
      </div>
    </div>
  );
}
