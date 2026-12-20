import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { BrandMark } from '../components/BrandMark';

const PREVIEW_DOTS = Array.from({ length: 28 }, (_, idx) => idx);

export function LandingPage() {
  const navigate = useNavigate();

  return (
    <div style={{ minHeight: '100vh', background: 'var(--ivory)' }}>
      {/* Hero Band (matches uploaded reference image 5) */}
      <section className="sf-atmosphere" style={{ color: '#FFFFFF', paddingBottom: 112 }}>
        <nav
          style={{
            maxWidth: 1220,
            margin: '0 auto',
            padding: '22px 28px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 20,
            flexWrap: 'wrap',
          }}
        >
          <BrandMark size={22} />

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 26,
              fontSize: 13.5,
              color: 'rgba(255,255,255,0.84)',
            }}
          >
            <a href="#platform">Platform</a>
            <a href="#choose-door">For planners</a>
            <a href="#choose-door">For families</a>
            <a href="#venue-preview">Venue preview</a>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <Link
              to="/auth?mode=login&role=planner"
              style={{ fontSize: 13.5, fontWeight: 500, color: '#FFFFFF' }}
            >
              Log in
            </Link>
            <Link to="/auth?mode=signup&role=planner" className="sf-btn sf-btn--accent sf-btn--sm">
              Get started
            </Link>
          </div>
        </nav>

        <div
          style={{
            maxWidth: 960,
            margin: '0 auto',
            padding: '76px 28px 20px',
            textAlign: 'center',
            position: 'relative',
          }}
        >
          {/* Floating circular badge */}
          <button
            type="button"
            onClick={() => navigate('/auth?mode=login&role=planner')}
            style={{
              position: 'absolute',
              right: '2%',
              top: '56px',
              width: 118,
              height: 118,
              borderRadius: '50%',
              background: 'var(--orange)',
              color: 'var(--plum)',
              border: 'none',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 14px 36px rgba(38, 13, 22, 0.35)',
              fontWeight: 700,
              fontSize: 14,
              lineHeight: 1.25,
              transition: 'transform 200ms ease',
            }}
          >
            <span>Click to</span>
            <span className="sf-serif-italic" style={{ fontSize: 16, fontWeight: 600, marginTop: 2 }}>
              Explore
            </span>
          </button>

          <div
            style={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.72)',
              marginBottom: 22,
            }}
          >
            · HYDERABAD · JAIPUR · UDAIPUR — 2026
          </div>

          <h1
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: 'clamp(44px, 7.2vw, 84px)',
              fontWeight: 700,
              lineHeight: 1.0,
              color: '#FFFFFF',
              letterSpacing: '-0.025em',
            }}
          >
            Every guest,
            <br />
            <em style={{ fontStyle: 'italic', fontWeight: 500 }}>seated beautifully.</em>
          </h1>

          <p
            style={{
              maxWidth: 490,
              margin: '26px auto 34px',
              fontSize: 15.5,
              lineHeight: 1.6,
              color: 'rgba(255,255,255,0.84)',
            }}
          >
            The calm, simple portal where wedding planners and hosting families manage guest lists,
            seating and the big day together.
          </p>

          <Link to="/auth?mode=login&role=planner" className="sf-btn sf-btn--accent sf-btn--lg">
            Enter the portal
          </Link>
        </div>
      </section>

      {/* What It Does — Ivory Band */}
      <section id="platform" style={{ background: 'var(--ivory)', padding: '86px 28px' }}>
        <div style={{ maxWidth: 1160, margin: '0 auto' }}>
          <div className="sf-eyebrow" style={{ marginBottom: 12 }}>
            WHAT IT DOES
          </div>
          <h2
            style={{
              fontSize: 'clamp(32px, 4.4vw, 52px)',
              lineHeight: 1.08,
              color: 'var(--plum)',
              maxWidth: 520,
              marginBottom: 52,
            }}
          >
            Three things, done <em style={{ fontStyle: 'italic', fontWeight: 500 }}>really</em> well.
          </h2>

          <div className="sf-grid-3" style={{ gap: 36 }}>
            {[
              {
                num: '01',
                title: 'Guest lists, effortless',
                body: 'Upload a CSV or Excel sheet. Families, dietary needs and access requirements stay organized for every wedding.',
              },
              {
                num: '02',
                title: 'Seating that thinks',
                body: 'Review table capacities, accessibility needs and separation rules before publishing the final layout to the family.',
              },
              {
                num: '03',
                title: 'A calm wedding day',
                body: 'Live check-in, arrival tracking and last-minute RSVP changes handled smoothly from one focused screen.',
              },
            ].map((item) => (
              <div key={item.num} style={{ borderTop: '1px solid var(--border-strong)', paddingTop: 22 }}>
                <div
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontStyle: 'italic',
                    fontSize: 42,
                    fontWeight: 500,
                    color: 'var(--gold)',
                    lineHeight: 1,
                    marginBottom: 18,
                  }}
                >
                  {item.num}
                </div>
                <h3 style={{ fontSize: 20, fontWeight: 700, color: 'var(--plum)', marginBottom: 10 }}>
                  {item.title}
                </h3>
                <p style={{ fontSize: 13.5, lineHeight: 1.65, color: 'var(--text-muted)' }}>
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Choose Your Door — Burgundy Band */}
      <section
        id="choose-door"
        style={{ background: 'var(--burgundy)', color: '#FFFFFF', padding: '86px 28px' }}
      >
        <div style={{ maxWidth: 1160, margin: '0 auto' }}>
          <div
            style={{
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: 'rgba(255,255,255,0.68)',
              marginBottom: 12,
            }}
          >
            CHOOSE YOUR DOOR
          </div>
          <h2
            style={{
              fontSize: 'clamp(34px, 4.5vw, 52px)',
              color: '#FFFFFF',
              marginBottom: 42,
            }}
          >
            Who&apos;s <em style={{ fontStyle: 'italic', fontWeight: 500 }}>joining</em> us?
          </h2>

          <div className="sf-grid-2" style={{ gap: 22 }}>
            <div
              style={{
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: 18,
                padding: '32px 34px',
                background: 'rgba(255,255,255,0.03)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 14,
              }}
            >
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 600,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: 'rgba(255,255,255,0.72)',
                }}
              >
                FOR PLANNERS
              </span>
              <h3 style={{ fontSize: 30, color: '#FFFFFF' }}>Event manager</h3>
              <p style={{ fontSize: 14, lineHeight: 1.6, color: 'rgba(255,255,255,0.82)', maxWidth: 420 }}>
                Run every wedding in one workspace: guests, venues, seating plans and day-of
                operations.
              </p>
              <Link
                to="/auth?mode=signup&role=planner"
                className="sf-btn sf-btn--accent"
                style={{ marginTop: 10 }}
              >
                Sign up as planner
              </Link>
            </div>

            <div
              style={{
                border: '1px solid rgba(255,255,255,0.2)',
                borderRadius: 18,
                padding: '32px 34px',
                background: 'rgba(255,255,255,0.03)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'flex-start',
                gap: 14,
              }}
            >
              <span
                style={{
                  fontSize: 10.5,
                  fontWeight: 600,
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: 'rgba(255,255,255,0.72)',
                }}
              >
                FOR FAMILIES
              </span>
              <h3 style={{ fontSize: 30, color: '#FFFFFF' }}>Hosting family</h3>
              <p style={{ fontSize: 14, lineHeight: 1.6, color: 'rgba(255,255,255,0.82)', maxWidth: 420 }}>
                Follow your wedding countdown, share guest updates, track RSVPs and view the seating
                your planner publishes.
              </p>
              <Link
                to="/auth?mode=signup&role=family"
                className="sf-btn sf-btn--accent"
                style={{ marginTop: 10 }}
              >
                Sign up as family
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Venue Preview — Dark Plum Band */}
      <section
        id="venue-preview"
        style={{ background: 'var(--plum)', color: '#FFFFFF', padding: '86px 28px' }}
      >
        <div
          style={{
            maxWidth: 1160,
            margin: '0 auto',
            display: 'grid',
            gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.15fr)',
            gap: 48,
            alignItems: 'center',
          }}
        >
          <div>
            <div
              style={{
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.14em',
                textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.58)',
                marginBottom: 12,
              }}
            >
              VENUE PREVIEW
            </div>
            <h2
              style={{
                fontSize: 'clamp(32px, 4vw, 48px)',
                color: '#FFFFFF',
                lineHeight: 1.08,
                marginBottom: 18,
              }}
            >
              See the room <em style={{ fontStyle: 'italic', fontWeight: 500 }}>before</em> the room.
            </h2>
            <p style={{ fontSize: 14.5, lineHeight: 1.65, color: 'rgba(255,255,255,0.75)', marginBottom: 28 }}>
              Designed to plug directly into your team&apos;s interactive 3D venue view — showing
              tables, capacities, accessibility needs and guest placements at a glance.
            </p>
            <button
              type="button"
              onClick={() => navigate('/auth?mode=login&role=planner')}
              className="sf-btn sf-btn--ghost-light"
            >
              <span>Preview planner workspace</span>
              <ArrowRight size={15} />
            </button>
          </div>

          {/* Decorative static architectural preview (not a competing 3D engine) */}
          <div
            style={{
              borderRadius: 22,
              border: '1px solid rgba(255,255,255,0.08)',
              background: 'linear-gradient(160deg, #32111D 0%, #240C15 100%)',
              padding: '32px 28px',
              boxShadow: '0 24px 50px rgba(0,0,0,0.35)',
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                gap: 16,
                justifyItems: 'center',
              }}
            >
              {PREVIEW_DOTS.map((idx) => {
                const isOrange = idx === 7;
                const isGlow = idx === 12 || idx === 18;
                return (
                  <div
                    key={idx}
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: '50%',
                      background: isGlow
                        ? '#FFC947'
                        : isOrange
                        ? '#FF9015'
                        : '#C47D0E',
                      boxShadow: isGlow
                        ? '0 0 22px rgba(255, 201, 71, 0.72)'
                        : isOrange
                        ? '0 0 20px rgba(255, 144, 21, 0.65)'
                        : 'inset 0 -3px 0 rgba(38, 13, 22, 0.35)',
                    }}
                  />
                );
              })}
            </div>
            <div
              style={{
                marginTop: 22,
                textAlign: 'center',
                fontSize: 11,
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: 'rgba(255,255,255,0.46)',
              }}
            >
              Taj Falaknuma Palace · Venue3D Integration Slot
            </div>
          </div>
        </div>
      </section>

      <footer
        style={{
          background: '#1B080F',
          color: 'rgba(255,255,255,0.55)',
          padding: '22px 28px',
          fontSize: 12,
        }}
      >
        <div
          style={{
            maxWidth: 1160,
            margin: '0 auto',
            display: 'flex',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <span>© 2026 ShaadiFlow · Indian Wedding Seating &amp; Coordination SaaS</span>
          <span>Hyderabad · Jaipur · Udaipur</span>
        </div>
      </footer>
    </div>
  );
}
