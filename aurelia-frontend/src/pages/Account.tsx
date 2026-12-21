import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  Phone,
  LogOut,
  Heart,
  Building2,
  ShieldCheck,
} from 'lucide-react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { useLocationContext } from '@/contexts/LocationContext';
import { useUserAuth } from '@/contexts/UserAuthContext';
import { useSaved } from '@/contexts/SavedContext';
import '@/styles/auth.css';

import puneAuthVideo from '@/assets/images/pune-herosection-updated.mp4';

const DUBAI_AUTH_VIDEO = 'https://binghattiweb.imgix.net/hero-desktop-new-1.mp4';

export default function Account() {
  const { user, logout } = useUserAuth();
  const { isDubai, market } = useLocationContext();
  const { saved } = useSaved();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const bgVideo = isDubai ? DUBAI_AUTH_VIDEO : puneAuthVideo;

  const handleLogout = async () => {
    if (signingOut) return;
    setSigningOut(true);
    await logout();
    navigate('/login');
  };

  if (!user) return null;

  return (
    <>
      <InnerPageBanner
        eyebrow="Aurelia Membership"
        title={`Welcome, ${user.name}`}
        sub="Manage your Aurelia Real Estate member profile and shortlist access."
        img={!isDubai ? 'lodha-massimo-1.jpg' : 'binghatti-aquarise-16.webp'}
        pos="center 50%"
        crumbs={[['Home', '/'], ['Account']]}
      />

      <section className="auth-page" style={{ position: 'relative', overflow: 'hidden' }}>
        <video
          key={bgVideo}
          src={bgVideo}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            zIndex: 0,
            pointerEvents: 'none',
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.4) 45%, rgba(0,0,0,0.65) 100%)',
            zIndex: 1,
            pointerEvents: 'none',
          }}
        />

        <div className="auth-card-wrap" style={{ position: 'relative', zIndex: 2 }}>
          <div className="auth-card">
            <div className="auth-header">
              {user.avatar ? (
                <img
                  src={user.avatar}
                  alt={user.name}
                  style={{
                    width: '68px',
                    height: '68px',
                    borderRadius: '50%',
                    objectFit: 'cover',
                    margin: '0 auto 14px',
                    border: '2px solid var(--gold)',
                  }}
                />
              ) : (
                <div
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    margin: '0 auto 14px',
                    background: 'rgba(180, 146, 74, 0.14)',
                    color: 'var(--bur)',
                    display: 'grid',
                    placeItems: 'center',
                    border: '2px solid var(--gold)',
                  }}
                >
                  <User size={28} />
                </div>
              )}
              <small>Authenticated Member</small>
              <h1>{user.name}</h1>
              <p>Active Aurelia Real Estate member profile</p>
            </div>

            <div
              style={{
                display: 'grid',
                gap: '12px',
                padding: '16px',
                background: 'rgba(248, 245, 239, 0.85)',
                borderRadius: '10px',
                border: '1px solid rgba(180, 146, 74, 0.25)',
                marginBottom: '20px',
                fontSize: '14px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Mail size={16} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                <span>{user.email}</span>
              </div>
              {user.phone && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Phone size={16} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                  <span>{user.phone}</span>
                </div>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <ShieldCheck size={16} style={{ color: 'var(--gold)', flexShrink: 0 }} />
                <span>
                  Sign-in method:{' '}
                  {user.authProvider === 'both'
                    ? 'Email & Google'
                    : user.authProvider === 'google'
                      ? 'Google Account'
                      : 'Email & Password'}
                </span>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '10px' }}>
              <Link
                to="/saved"
                className="btn-o"
                style={{ width: '100%', justifyContent: 'center' }}
              >
                <Heart size={16} /> Saved Properties ({saved.length})
              </Link>
              <Link
                to={`/properties?market=${market}`}
                className="btn-o"
                style={{ width: '100%', justifyContent: 'center' }}
              >
                <Building2 size={16} /> Explore {isDubai ? 'Dubai' : 'Pune'} Properties
              </Link>
              <button
                type="button"
                className="btn gold auth-submit-btn"
                onClick={handleLogout}
                disabled={signingOut}
                style={{ marginTop: '8px' }}
              >
                <LogOut size={16} /> {signingOut ? 'Signing Out...' : 'Sign Out'}
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
