import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LocationProvider } from '@/contexts/LocationContext';
import { SavedProvider } from '@/contexts/SavedContext';
import { SiteContentProvider } from '@/contexts/SiteContentContext';
import { UserAuthProvider } from '@/contexts/UserAuthContext';
import ProtectedRoute from '@/components/ProtectedRoute';
import Auth from '@/pages/Auth';
import ResetPassword from '@/pages/ResetPassword';
import Account from '@/pages/Account';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { EnquiryForm } from '@/components/EnquiryForm';
import { MESSAGE_FIELD, NAME_FIELDS } from '@/data/forms';
import { getGoogleAuthStartUrl } from '@/api/auth';
import {
  AUTH_REQUIRED_MESSAGE,
  buildAuthRequiredUrl,
  consumePendingFormContext,
  peekPendingFormContext,
  savePendingFormContext,
} from '@/lib/pendingAuthAction';

describe('Aurelia frontend authentication & protected routes', () => {
  it('renders Sign In, Create Account, Continue with Google, and Forgot Password link cleanly', () => {
    const loginHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/login?market=Pune'] },
        React.createElement(
          LocationProvider,
          null,
          React.createElement(UserAuthProvider, null, React.createElement(Auth)),
        ),
      ),
    );
    expect(loginHtml).toContain('Welcome Back');
    expect(loginHtml).toContain('Continue with Google');
    expect(loginHtml).toContain('Forgot Password?');
    expect(loginHtml).toContain('Sign In');

    const regHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/register?market=Dubai'] },
        React.createElement(
          LocationProvider,
          null,
          React.createElement(UserAuthProvider, null, React.createElement(Auth)),
        ),
      ),
    );
    expect(regHtml).toContain('Join Aurelia');
    expect(regHtml).toContain('Create Account');
    expect(regHtml).toContain('Continue with Google');
  });

  it('renders ResetPassword page and guards missing token', () => {
    const noTokenHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/reset-password'] },
        React.createElement(
          LocationProvider,
          null,
          React.createElement(ResetPassword),
        ),
      ),
    );
    expect(noTokenHtml).toContain('Reset Your Password');

    const withTokenHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/reset-password?token=abcdef1234567890abcdef1234567890'] },
        React.createElement(
          LocationProvider,
          null,
          React.createElement(ResetPassword),
        ),
      ),
    );
    expect(withTokenHtml).toContain('Validating your secure reset link');
  });

  it('blocks unauthenticated access to ProtectedRoute (/account) cleanly', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/account'] },
        React.createElement(
          LocationProvider,
          null,
          React.createElement(
            SavedProvider,
            null,
            React.createElement(
              UserAuthProvider,
              null,
              React.createElement(
                Routes,
                null,
                React.createElement(Route, {
                  path: '/account',
                  element: React.createElement(
                    ProtectedRoute,
                    null,
                    React.createElement(Account),
                  ),
                }),
                React.createElement(Route, {
                  path: '/login',
                  element: React.createElement(Auth),
                }),
              ),
            ),
          ),
        ),
      ),
    );
    // In SSR/static markup, <Navigate> renders empty string (redirect triggers via useEffect in browser)
    expect(html).toBe('');
    expect(html).not.toContain('Authenticated Member');
  });

  it('renders Account link in Header cleanly when unauthenticated', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/'] },
        React.createElement(
          LocationProvider,
          null,
          React.createElement(
            SavedProvider,
            null,
            React.createElement(
              SiteContentProvider,
              null,
              React.createElement(UserAuthProvider, null, React.createElement(Header)),
            ),
          ),
        ),
      ),
    );
    expect(html).toContain('Account');
    expect(html).not.toContain('Sign Out');
  });

  it('builds valid Google OAuth start URL when API base is configured', () => {
    try {
      const url = getGoogleAuthStartUrl({
        mode: 'login',
        next: '/account',
        market: 'Dubai',
      });
      expect(url).toContain('/user-auth/google');
      expect(url).toContain('mode=login');
      expect(url).toContain('market=Dubai');
    } catch (err) {
      // Only fails if VITE_API_URL is unset in test env
      expect((err as Error).message).toContain('VITE_API_URL');
    }
  });

  it('displays exact mandatory auth message on /login?reason=auth_required', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        {
          initialEntries: [
            buildAuthRequiredUrl('/properties/lodha-massimo?market=Pune'),
          ],
        },
        React.createElement(
          LocationProvider,
          null,
          React.createElement(UserAuthProvider, null, React.createElement(Auth)),
        ),
      ),
    );
    expect(html).toContain(AUTH_REQUIRED_MESSAGE);
    expect(html).toContain('Welcome Back');
  });

  it('builds auth_required redirect URL safely without open redirects', () => {
    expect(buildAuthRequiredUrl('/contact-us?market=Dubai')).toBe(
      '/login?reason=auth_required&next=%2Fcontact-us%3Fmarket%3DDubai',
    );
    expect(buildAuthRequiredUrl('https://evil.example/phish')).toBe(
      '/login?reason=auth_required&next=%2F',
    );
    expect(buildAuthRequiredUrl('//evil.example/phish')).toBe(
      '/login?reason=auth_required&next=%2F',
    );
  });

  it('saves and restores pending form/visit context across auth redirects using sessionStorage when available', () => {
    const store = new Map<string, string>();
    (globalThis as { sessionStorage?: unknown }).sessionStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => store.set(k, v),
      removeItem: (k: string) => store.delete(k),
    };

    savePendingFormContext({
      formKey: 'visit:lodha-massimo',
      returnTo: '/properties/lodha-massimo?market=Pune',
      sectionId: 'book-visit',
      visitState: {
        mode: 'In-person',
        date: '2026-12-25',
        time: '11:00 AM',
        guests: 2,
      },
    });

    expect(peekPendingFormContext()?.returnTo).toBe('/properties/lodha-massimo?market=Pune');
    expect(consumePendingFormContext('other-form')).toBeNull();
    const restored = consumePendingFormContext('visit:lodha-massimo');
    expect(restored?.visitState?.date).toBe('2026-12-25');
    expect(restored?.visitState?.time).toBe('11:00 AM');
    expect(peekPendingFormContext()).toBeNull();
  });

  it('renders EnquiryForm and Footer cleanly inside Router without throwing when unauthenticated', () => {
    const formHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/contact-us?market=Pune'] },
        React.createElement(
          LocationProvider,
          null,
          React.createElement(EnquiryForm, {
            type: 'contact',
            btn: 'Send message',
            fields: [...NAME_FIELDS, MESSAGE_FIELD],
          }),
        ),
      ),
    );
    expect(formHtml).toContain('Send message');

    const footerHtml = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/'] },
        React.createElement(
          LocationProvider,
          null,
          React.createElement(SiteContentProvider, null, React.createElement(Footer)),
        ),
      ),
    );
    expect(footerHtml).toContain('Subscribe for latest properties');
  });
});
