import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BrandMark } from '../components/BrandMark';
import { useAppState } from '../hooks/useAppState';
import type { UserRole } from '../types';

export function AuthPage() {
  const [params] = useSearchParams();
  const initialRole: UserRole = params.get('role') === 'family' ? 'family' : 'planner';
  const initialMode: 'signup' | 'login' = params.get('mode') === 'login' ? 'login' : 'signup';

  const [role, setRole] = useState<UserRole>(initialRole);
  const [mode, setMode] = useState<'signup' | 'login'>(initialMode);
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [weddingCode, setWeddingCode] = useState('AM-27DEC-400');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  const { login, register, pushToast } = useAppState();
  const navigate = useNavigate();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === 'login') {
      login(
        email || (role === 'planner' ? 'priya@utsavweddings.in' : 'family@mehra.in'),
        role,
        weddingCode
      );
      pushToast(
        role === 'planner'
          ? 'Signed in to planner workspace (mock auth)'
          : 'Entered family portal (mock auth)'
      );
    } else {
      register({
        name: name || (role === 'planner' ? 'Priya Sharma' : 'Mehra family'),
        email: email || (role === 'planner' ? 'priya@utsavweddings.in' : 'family@mehra.in'),
        phone,
        role,
        companyName: company || 'Utsav Weddings & Events',
        weddingCode,
      });
      pushToast(
        role === 'planner'
          ? 'Planner account created (mock auth)'
          : 'Family account created (mock auth)'
      );
    }

    navigate(role === 'planner' ? '/planner' : '/family');
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))',
      }}
    >
      {/* Left Atmospheric Panel (matches reference images 3 & 4) */}
      <div
        className="sf-atmosphere"
        style={{
          padding: '40px 48px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          color: '#FFFFFF',
          minHeight: 420,
        }}
      >
        <Link to="/">
          <BrandMark size={22} />
        </Link>

        <div style={{ maxWidth: 440, margin: '48px 0' }}>
          {role === 'planner' ? (
            <>
              <h1
                style={{
                  fontSize: 'clamp(36px, 4.2vw, 54px)',
                  color: '#FFFFFF',
                  lineHeight: 1.06,
                  marginBottom: 18,
                }}
              >
                Run every wedding,
                <br />
                <em style={{ fontStyle: 'italic', fontWeight: 500 }}>beautifully calm.</em>
              </h1>
              <p style={{ fontSize: 15, lineHeight: 1.6, color: 'rgba(255,255,255,0.84)' }}>
                One workspace for guest lists, seating and the wedding day.
              </p>
            </>
          ) : (
            <>
              <h1
                style={{
                  fontSize: 'clamp(36px, 4.2vw, 54px)',
                  color: '#FFFFFF',
                  lineHeight: 1.06,
                  marginBottom: 18,
                }}
              >
                Your big day,
                <br />
                <em style={{ fontStyle: 'italic', fontWeight: 500 }}>all in one place.</em>
              </h1>
              <p style={{ fontSize: 15, lineHeight: 1.6, color: 'rgba(255,255,255,0.84)' }}>
                Follow RSVPs, add guests and see your seating, with your planner beside you.
              </p>
            </>
          )}
        </div>

        <div
          style={{
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.16em',
            textTransform: 'uppercase',
            color: 'rgba(255,255,255,0.78)',
          }}
        >
          HYDERABAD · JAIPUR · UDAIPUR
        </div>
      </div>

      {/* Right Warm Ivory Form Panel */}
      <div
        style={{
          background: 'var(--ivory)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '44px 32px',
        }}
      >
        <div style={{ width: '100%', maxWidth: 440 }}>
          {/* Account type segmented control */}
          <div className="sf-segment" style={{ width: '100%', marginBottom: 28 }}>
            <button
              type="button"
              className={`sf-segment__btn ${role === 'planner' ? 'sf-segment__btn--active' : ''}`}
              onClick={() => setRole('planner')}
            >
              Event manager
            </button>
            <button
              type="button"
              className={`sf-segment__btn ${role === 'family' ? 'sf-segment__btn--active' : ''}`}
              onClick={() => setRole('family')}
            >
              Hosting family
            </button>
          </div>

          {/* Mode tabs */}
          <div className="sf-tabs" style={{ marginBottom: 22 }}>
            <button
              type="button"
              className={`sf-tab ${mode === 'signup' ? 'sf-tab--active' : ''}`}
              onClick={() => setMode('signup')}
            >
              Sign up
            </button>
            <button
              type="button"
              className={`sf-tab ${mode === 'login' ? 'sf-tab--active' : ''}`}
              onClick={() => setMode('login')}
            >
              Log in
            </button>
          </div>

          <h2
            style={{
              fontSize: 30,
              lineHeight: 1.15,
              color: 'var(--plum)',
              marginBottom: 22,
            }}
          >
            {mode === 'signup' ? 'Create your ' : 'Welcome back, '}
            <em style={{ fontStyle: 'italic', fontWeight: 500 }}>
              {role === 'planner' ? 'planner' : 'family'}
            </em>
            {mode === 'signup' ? ' account' : ''}
          </h2>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            {mode === 'signup' && (
              <div className="sf-field">
                <label className="sf-label" htmlFor="auth-name">
                  Full name
                </label>
                <input
                  id="auth-name"
                  className="sf-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={role === 'planner' ? 'Priya Sharma' : 'Mehra Family'}
                />
              </div>
            )}

            {role === 'planner' && mode === 'signup' && (
              <div className="sf-field">
                <label className="sf-label" htmlFor="auth-company">
                  Company
                </label>
                <input
                  id="auth-company"
                  className="sf-input"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Utsav Weddings & Events"
                />
              </div>
            )}

            {role === 'family' && (
              <div className="sf-field">
                <label className="sf-label" htmlFor="auth-code">
                  Wedding code (from your planner)
                </label>
                <input
                  id="auth-code"
                  className="sf-input"
                  value={weddingCode}
                  onChange={(e) => setWeddingCode(e.target.value)}
                  placeholder="AM-27DEC-400"
                />
              </div>
            )}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: mode === 'signup' ? '1fr 1fr' : '1fr',
                gap: 12,
              }}
            >
              <div className="sf-field">
                <label className="sf-label" htmlFor="auth-email">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  className="sf-input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={role === 'planner' ? 'priya@utsav.in' : 'family@mehra.in'}
                />
              </div>

              {mode === 'signup' && (
                <div className="sf-field">
                  <label className="sf-label" htmlFor="auth-phone">
                    Phone
                  </label>
                  <input
                    id="auth-phone"
                    className="sf-input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98xxx xxxxx"
                  />
                </div>
              )}
            </div>

            <div className="sf-field">
              <label className="sf-label" htmlFor="auth-password">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                className="sf-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••"
              />
            </div>

            <button
              type="submit"
              className="sf-btn sf-btn--primary sf-btn--lg sf-btn--block"
              style={{ marginTop: 6 }}
            >
              {mode === 'signup'
                ? 'Create account'
                : role === 'planner'
                ? 'Enter planner workspace'
                : 'Enter family portal'}
            </button>
          </form>

          <p
            style={{
              textAlign: 'center',
              marginTop: 18,
              fontSize: 12.5,
              color: 'var(--text-muted)',
            }}
          >
            {mode === 'signup' ? 'Already registered? ' : 'New to ShaadiFlow? '}
            <button
              type="button"
              onClick={() => setMode(mode === 'signup' ? 'login' : 'signup')}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                color: 'var(--plum)',
                fontWeight: 700,
              }}
            >
              {mode === 'signup' ? 'Log in' : 'Sign up'}
            </button>
          </p>

          <div
            style={{
              marginTop: 22,
              padding: '10px 14px',
              borderRadius: 10,
              background: 'rgba(214, 163, 61, 0.12)',
              border: '1px solid rgba(214, 163, 61, 0.35)',
              fontSize: 11.5,
              color: '#6E4C0E',
              lineHeight: 1.45,
            }}
          >
            <strong>Demo mode notice:</strong> Backend authentication is not implemented yet. This
            sign-in uses a local mock session so you can explore both portals safely.
          </div>
        </div>
      </div>
    </div>
  );
}
