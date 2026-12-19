import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from 'react-oidc-context';
import { Loader2, LogIn } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';
import { useAppState } from '../hooks/useAppState';
import { savePendingOidcSelection } from '../config/cognito';
import type { UserRole } from '../types';

export function AuthPage() {
  const [params] = useSearchParams();
  const initialRole: UserRole = params.get('role') === 'family' ? 'family' : 'planner';
  const initialMode: 'signup' | 'login' = params.get('mode') === 'login' ? 'login' : 'signup';

  const [role, setRole] = useState<UserRole>(initialRole);
  const [mode, setMode] = useState<'signup' | 'login'>(initialMode);
  const [weddingCode, setWeddingCode] = useState('AM-27DEC-400');

  const oidcAuth = useAuth();
  const { user, login, pushToast } = useAppState();
  const navigate = useNavigate();

  // If already authenticated via Cognito, route straight to workspace
  useEffect(() => {
    if (oidcAuth.isAuthenticated && user) {
      navigate(user.role === 'family' ? '/family' : '/planner', { replace: true });
    }
  }, [oidcAuth.isAuthenticated, user, navigate]);

  const handleCognitoSignIn = async () => {
    savePendingOidcSelection(role, role === 'family' ? weddingCode : undefined);
    try {
      await oidcAuth.signinRedirect();
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Unable to start sign-in redirect',
        'error'
      );
    }
  };

  const handleLocalPreview = () => {
    login(
      role === 'planner' ? 'priya@utsavweddings.in' : 'family@mehra.in',
      role,
      role === 'family' ? weddingCode : undefined
    );
    pushToast(
      role === 'planner'
        ? 'Entered planner workspace (local preview)'
        : 'Entered family portal (local preview)'
    );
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
      {/* Left Atmospheric Panel (preserves original ShaadiFlow design) */}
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

      {/* Right Warm Ivory Panel */}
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
              marginBottom: 10,
            }}
          >
            {mode === 'signup' ? 'Create your ' : 'Welcome back, '}
            <em style={{ fontStyle: 'italic', fontWeight: 500 }}>
              {role === 'planner' ? 'planner' : 'family'}
            </em>
            {mode === 'signup' ? ' account' : ''}
          </h2>

          <p className="sf-muted" style={{ fontSize: 13.5, lineHeight: 1.55, marginBottom: 22 }}>
            {mode === 'signup'
              ? 'You’ll be redirected to our secure sign-in screen to create your account and verify your email or phone.'
              : 'Sign in securely with your email or phone number to access your ShaadiFlow workspace.'}
          </p>

          {role === 'family' && (
            <div className="sf-field" style={{ marginBottom: 18 }}>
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

          {oidcAuth.error && (
            <div
              role="alert"
              style={{
                marginBottom: 16,
                padding: '10px 14px',
                borderRadius: 10,
                background: 'var(--danger-bg)',
                border: '1px solid #EBC0C0',
                color: 'var(--danger)',
                fontSize: 12.5,
                lineHeight: 1.45,
              }}
            >
              Sign-in error: {oidcAuth.error.message}
            </div>
          )}

          <button
            type="button"
            className="sf-btn sf-btn--primary sf-btn--lg sf-btn--block"
            onClick={() => void handleCognitoSignIn()}
            disabled={oidcAuth.isLoading}
          >
            {oidcAuth.isLoading ? (
              <>
                <Loader2 size={16} className="sf-spin" />
                <span>Connecting...</span>
              </>
            ) : (
              <>
                <LogIn size={16} />
                <span>
                  {mode === 'signup'
                    ? `Sign up as ${role === 'planner' ? 'planner' : 'family'}`
                    : `Sign in as ${role === 'planner' ? 'planner' : 'family'}`}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            className="sf-btn sf-btn--secondary sf-btn--block"
            style={{ marginTop: 12 }}
            onClick={handleLocalPreview}
          >
            Continue in local preview (demo only)
          </button>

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
        </div>
      </div>
    </div>
  );
}
