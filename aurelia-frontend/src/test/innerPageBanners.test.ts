import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { LocationProvider } from '@/contexts/LocationContext';
import { SavedProvider } from '@/contexts/SavedContext';
import Projects from '@/pages/Projects';
import Properties from '@/pages/Properties';
import About from '@/pages/About';
import PropertyManagement from '@/pages/PropertyManagement';
import Invest from '@/pages/Invest';
import ListProperty from '@/pages/ListProperty';
import Developers from '@/pages/Developers';
import Insights from '@/pages/Insights';
import Team from '@/pages/Team';
import Contact from '@/pages/Contact';
import Careers from '@/pages/Careers';
import Saved from '@/pages/Saved';
import Auth from '@/pages/Auth';
import PrivacyPolicy from '@/pages/PrivacyPolicy';
import NotFound from '@/pages/NotFound';

const ROUTES: Array<{ path: string; el: React.ReactElement }> = [
  { path: '/exclusive-projects', el: React.createElement(Projects) },
  { path: '/properties', el: React.createElement(Properties) },
  { path: '/about', el: React.createElement(About) },
  { path: '/property-management', el: React.createElement(PropertyManagement) },
  { path: '/invest', el: React.createElement(Invest) },
  { path: '/list-your-property', el: React.createElement(ListProperty) },
  { path: '/developers', el: React.createElement(Developers) },
  { path: '/insights', el: React.createElement(Insights) },
  { path: '/team', el: React.createElement(Team) },
  { path: '/contact-us', el: React.createElement(Contact) },
  { path: '/careers', el: React.createElement(Careers) },
  { path: '/saved', el: React.createElement(Saved) },
  { path: '/login', el: React.createElement(Auth) },
  { path: '/register', el: React.createElement(Auth) },
  { path: '/privacy-policy', el: React.createElement(PrivacyPolicy) },
  { path: '/nonexistent-route', el: React.createElement(NotFound) },
];

function renderPageBannerSrc(routePath: string, market: 'Pune' | 'Dubai'): string {
  const html = renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [`${routePath}?market=${market}`] },
      React.createElement(
        LocationProvider,
        null,
        React.createElement(
          SavedProvider,
          null,
          React.createElement(
            Routes,
            null,
            ...ROUTES.map((r) =>
              React.createElement(Route, { key: r.path, path: r.path, element: r.el }),
            ),
            React.createElement(Route, { path: '*', element: React.createElement(NotFound) }),
          ),
        ),
      ),
    ),
  );
  const m = html.match(/<img[^>]+class="ph-bg"[^>]+src="([^"]+)"/);
  expect(m, `Expected .ph-bg banner img on ${routePath} (${market})`).toBeTruthy();
  return m![1];
}

describe('Inner Page Banners (Pune & Dubai)', () => {
  it('renders resolved market-specific banner images on every inner page', () => {
    for (const r of ROUTES) {
      const puneSrc = renderPageBannerSrc(r.path, 'Pune');
      const dubaiSrc = renderPageBannerSrc(r.path, 'Dubai');

      expect(puneSrc).toBeTruthy();
      expect(dubaiSrc).toBeTruthy();
      expect(puneSrc).not.toMatch(/^https?:\/\//);
      expect(dubaiSrc).not.toMatch(/^https?:\/\//);
      expect(puneSrc, `Expected different Pune & Dubai banners on ${r.path}`).not.toBe(dubaiSrc);
    }
  });
});
