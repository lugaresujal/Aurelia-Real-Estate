import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  MapPin,
  Phone,
  ChevronDown,
  Menu,
  X,
  Building2,
  Heart,
  User,
} from 'lucide-react';
import { A } from '@/lib/assets';
import { getNav } from '@/data/navigation';
import { SITE } from '@/data/site';
import { useSaved } from '@/contexts/SavedContext';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';
import { useUserAuth } from '@/contexts/UserAuthContext';
import { useScrolled } from '@/hooks/useScrolled';
import { useIsMobile } from '@/hooks/use-mobile';
import CountrySelector from '@/components/layout/CountrySelector';
import '@/styles/auth.css';

// Extra left shift (px) for the logo so it lines up with the page text.
// Increase to move the logo further left, decrease to move it right.
const LOGO_SHIFT = 8;

export default function Header() {
  const { saved } = useSaved();
  const { market, locationInfo } = useLocationContext();
  const { user, isAuthenticated, logout } = useUserAuth();
  const { loaded, getProjects } = useSiteContent();
  const { pathname, search } = useLocation();
  const sc = useScrolled();
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [ac, setAc] = useState<number | null>(null);
  const [hid, setHid] = useState(false);
  const [pad, setPad] = useState<{ l: number; r: number } | null>(null);
  const home = pathname === '/';
  const baseNav = getNav(market);
  const navItems = loaded.projects
    ? baseNav.map(([t, to, sub], idx) =>
        idx === 0
          ? [
              t,
              to,
              [
                ...getProjects(market)
                  .slice(0, 5)
                  .map((p) => [p.name, '/exclusive-projects/' + p.id] as [string, string]),
                [market === 'Pune' ? 'View All Pune Projects' : 'View All Dubai Projects', '/exclusive-projects'] as [string, string],
              ],
            ] as [string, string, [string, string][]]
          : [t, to, sub] as [string, string, [string, string][]]
      )
    : baseNav;

  // Close every menu after a link is clicked (CSS :hover/:focus-within would otherwise keep the dropdown open).
  const closeMenus = () => {
    setOpen(false);
    setAc(null);
    setHid(true);
    (document.activeElement as HTMLElement | null)?.blur?.();
  };

  useEffect(() => {
    setOpen(false);
    setAc(null);
  }, [pathname, search]);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
  }, [open]);

  // Align logo / top bar with the page content (.w container) so the logo
  // starts on the same left line as the hero / page text.
  useEffect(() => {
    const measure = () => {
      const els = Array.from(document.querySelectorAll<HTMLElement>('.w'));
      const el = els.find((n) => !n.closest('header'));
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const cs = window.getComputedStyle(el);
      const left = Math.max(0, Math.round(rect.left + (parseFloat(cs.paddingLeft) || 0)));
      const right = Math.max(
        0,
        Math.round(
          document.documentElement.clientWidth - rect.right + (parseFloat(cs.paddingRight) || 0)
        )
      );

      setPad((p) => (p && p.l === left && p.r === right ? p : { l: left, r: right }));
    };

    // measure after the new page has rendered, and again once images/layout settle
    const t1 = window.setTimeout(measure, 0);
    const t2 = window.setTimeout(measure, 250);
    window.addEventListener('resize', measure);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener('resize', measure);
    };
  }, [pathname, search, market]);

  const alignStyle: React.CSSProperties | undefined = pad
    ? { paddingLeft: pad.l, paddingRight: pad.r }
    : undefined;

  return (
    <header
      className={
        'hd' +
        (home && !sc && !open ? ' tr' : '') +
        (sc ? ' sc' : '') +
        (hid ? ' nodd' : '')
      }
    >
      {/* Mobile menu only (.auth-m / .country-sel-m exist only in the mobile menu, desktop unaffected) */}
      <style>{`
        /* Account button: same look as the gold "List Your Property" button (black text) */
        .hd .auth-m .btn {
          display: flex !important;
          align-items: center;
          justify-content: center;
          gap: 6px;
          width: 100%;
        }
        .hd .auth-m .btn svg {
          color: inherit !important;
          stroke: currentColor !important;
        }

        /* Country selector: black text so the country name is visible on white */
        .hd .country-sel-m,
        .hd .country-sel-m * {
          color: #000 !important;
        }
        .hd .country-sel-m svg {
          stroke: #000 !important;
        }
      `}</style>

      <div className="top" style={alignStyle}>
        <span>
          <MapPin size={13} /> {locationInfo.topBarLocation}
        </span>
        <a href={locationInfo.phone.href}>
          <Phone size={13} /> {locationInfo.phone.display}
        </a>
        <div className="top-auth hide-m">
          {isAuthenticated && user ? (
            <>
              <Link to="/account">
                <User size={13} /> {user.name.split(' ')[0] || 'Account'}
              </Link>
              <span className="sep">|</span>
              <button
                type="button"
                onClick={() => void logout()}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#e6d6ae',
                  font: 'inherit',
                  cursor: 'pointer',
                  padding: 0,
                }}
              >
                Sign Out
              </button>
            </>
          ) : (
            <Link to="/login">
              <User size={13} /> Account
            </Link>
          )}
        </div>
      </div>

      <div className="hbar" style={alignStyle}>
        <Link to="/" className="brand" style={{ marginLeft: -LOGO_SHIFT }}>
          <img src={A('logo-new.png')} alt="Aurelia Real Estate Company" />
        </Link>

        <nav
          className={open ? 'open' : ''}
          aria-label="Main"
          onMouseLeave={() => setHid(false)}
        >
          {navItems.map(([t, to, sub], i) => (
            <div className={'ni' + (ac === i ? ' ex' : '')} key={t}>
              <Link
                to={to}
                className={pathname.startsWith(to) ? 'active' : ''}
                onClick={(e) => {
                  if (isMobile) {
                    e.preventDefault();
                    setAc(ac === i ? null : i);
                  } else {
                    closeMenus();
                  }
                }}
              >
                {t}
                <ChevronDown size={14} />
              </Link>
              <div className="dd">
                {sub.map(([s, l]) => (
                  <Link key={s} to={l} onClick={closeMenus}>
                    {s}
                  </Link>
                ))}
              </div>
            </div>
          ))}

          <div className="country-sel-m show-m">
            <CountrySelector isMobile />
          </div>

          <div className="auth-m show-m">
            {isAuthenticated && user ? (
              <>
                <Link to="/account" className="btn" onClick={closeMenus}>
                  <User size={14} /> {user.name.split(' ')[0] || 'Account'}
                </Link>
                <button
                  type="button"
                  className="btn-o"
                  onClick={() => {
                    closeMenus();
                    void logout();
                  }}
                >
                  Sign Out
                </button>
              </>
            ) : (
              <Link to="/login" className="btn" onClick={closeMenus}>
                <User size={14} /> Account
              </Link>
            )}
          </div>

          <Link to="/list-your-property" className="btn show-m" onClick={closeMenus}>
            List Your Property
          </Link>
        </nav>

        <Link
          to="/saved"
          className="hrt"
          aria-label={`Saved properties (${saved.length})`}
        >
          <Heart size={20} />
          {saved.length > 0 && <i>{saved.length}</i>}
        </Link>

        <CountrySelector className="hide-m" />

        <Link to="/list-your-property" className="btn hide-m">
          <Building2 size={16} /> List Your Property
        </Link>

        <button
          className="burger"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </header>
  );
}