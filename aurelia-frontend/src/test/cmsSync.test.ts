import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LocationProvider } from '@/contexts/LocationContext';
import {
  FALLBACK_VALUE,
  mapService,
  SiteContentContext,
  SiteContentProvider,
  useSiteContent,
} from '@/contexts/SiteContentContext';
import ServicesSection from '@/components/home/ServicesSection';
import Team from '@/pages/Team';
import { A, D } from '@/lib/assets';

let snap: {
  puneCount: number;
  dubaiCount: number;
  puneProjects: number;
  dubaiProjects: number;
  leaders: number;
  devsPune: number;
  devsDubai: number;
} | null = null;

function Probe() {
  const ctx = useSiteContent();
  snap = {
    puneCount: ctx.getListings('Pune').length,
    dubaiCount: ctx.getListings('Dubai').length,
    puneProjects: ctx.getProjects('Pune').length,
    dubaiProjects: ctx.getProjects('Dubai').length,
    leaders: ctx.getLeaders().length,
    devsPune: ctx.getDevelopers('Pune').length,
    devsDubai: ctx.getDevelopers('Dubai').length,
  };
  return null;
}

describe('SiteContentProvider & asset resolution', () => {
  it('provides full genuine Pune/Dubai inventory immediately before API hydration', () => {
    snap = null;
    renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/?market=Pune'] },
        React.createElement(
          LocationProvider,
          null,
          React.createElement(SiteContentProvider, null, React.createElement(Probe)),
        ),
      ),
    );

    expect(snap).not.toBeNull();
    expect(snap!.puneCount).toBe(20);
    expect(snap!.dubaiCount).toBe(21);
    expect(snap!.puneProjects).toBe(20);
    expect(snap!.dubaiProjects).toBe(21);
    expect(snap!.leaders).toBe(3);
    expect(snap!.devsPune).toBe(8);
    expect(snap!.devsDubai).toBe(8);
  });

  it('resolves bundled images, external URLs, and backend /uploads paths', () => {
    expect(A('rohan-ekam-1.jpg')).toBeTruthy();
    expect(A('https://example.com/photo.jpg')).toBe('https://example.com/photo.jpg');
    expect(A('/uploads/custom-1234.png')).toContain('/uploads/custom-1234.png');
    expect(D('godrej-properties.svg')).toBeTruthy();
  });

  it('renders the exact CMS-selected/uploaded images in What We Do ServicesSection without unrelated fallbacks', () => {
    const cmsServices = [
      mapService({
        id: 'svc-1',
        title: 'Custom Uploaded Service',
        icon: 'Home',
        description: 'Uploaded through CMS.',
        link: '/properties',
        image: '/uploads/cms-custom-whatwedo.webp',
      }),
      mapService({
        id: 'svc-2',
        title: 'Media Library Service',
        icon: 'Layers',
        description: 'Selected from Media Library.',
        link: '/invest',
        image: '/site-assets/images/rohan-ekam-1.jpg',
      }),
      mapService({
        id: 'svc-3',
        title: 'External URL Service',
        icon: 'Globe',
        description: 'External CDN image.',
        link: '/contact-us',
        image: 'https://cdn.example.com/aurelia-service.jpg',
      }),
      mapService({
        id: 'svc-4',
        title: 'No Image Service',
        icon: 'Building2',
        description: 'Intentionally has no image.',
        link: '/about',
        image: '',
      }),
    ];

    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/?market=Pune'] },
        React.createElement(
          LocationProvider,
          null,
          React.createElement(
            SiteContentContext.Provider,
            {
              value: {
                ...FALLBACK_VALUE,
                loaded: { services: true },
                getServices: () => cmsServices,
              },
            },
            React.createElement(ServicesSection),
          ),
        ),
      ),
    );

    expect(html).toContain('/uploads/cms-custom-whatwedo.webp');
    expect(html).toContain('/site-assets/images/rohan-ekam-1.jpg');
    expect(html).toContain('https://cdn.example.com/aurelia-service.jpg');
    expect(html).not.toContain('service-bg-1.jpg');
    expect(html).not.toContain('service-bg-2.jpg');
    expect(html).not.toContain('service-bg-3.jpg');
    expect(html).not.toContain('service-bg-4.jpg');
    // Only 3 cards had images; the 4th card with empty image must NOT render a fallback img
    const imgTags = html.match(/class="sx-bg-img"/g) || [];
    expect(imgTags.length).toBe(3);
  });

  it('passes active market to getLeaders in Team page so Pune, Dubai, and Both stay separated', () => {
    const requestedMarkets: Array<string | undefined> = [];
    const renderFor = (market: 'Pune' | 'Dubai') =>
      renderToStaticMarkup(
        React.createElement(
          MemoryRouter,
          { initialEntries: [`/team?market=${market}`] },
          React.createElement(
            LocationProvider,
            null,
            React.createElement(
              SiteContentContext.Provider,
              {
                value: {
                  ...FALLBACK_VALUE,
                  loaded: { team: true },
                  getLeaders: (m) => {
                    requestedMarkets.push(m);
                    const all = [
                      {
                        name: 'Pune Only Member',
                        role: 'Advisor',
                        tab: 'Advisor',
                        pillar: 'Pune',
                        quote: '“Pune”',
                        story: 'Pune story',
                        img: 'yashowner.png.jpeg',
                        city: 'Pune',
                      },
                      {
                        name: 'Dubai Only Partner',
                        role: 'Partner',
                        tab: 'Partner',
                        pillar: 'Dubai',
                        quote: '“Dubai”',
                        story: 'Dubai story',
                        img: 'anjaliowner.png',
                        city: 'Dubai',
                      },
                      {
                        name: 'Both Markets Leader',
                        role: 'CEO',
                        tab: 'CEO',
                        pillar: 'Global',
                        quote: '“Both”',
                        story: 'Both story',
                        img: 'dipakowner.png',
                        city: 'Both',
                      },
                    ];
                    return all.filter((l) => !m || l.city === m || l.city === 'Both');
                  },
                },
              },
              React.createElement(Team),
            ),
          ),
        ),
      );

    const puneHtml = renderFor('Pune');
    expect(puneHtml).toContain('Pune Only Member');
    expect(puneHtml).toContain('Both Markets Leader');
    expect(puneHtml).not.toContain('Dubai Only Partner');

    const dubaiHtml = renderFor('Dubai');
    expect(dubaiHtml).toContain('Dubai Only Partner');
    expect(dubaiHtml).toContain('Both Markets Leader');
    expect(dubaiHtml).not.toContain('Pune Only Member');

    expect(requestedMarkets).toEqual(['Pune', 'Dubai']);
  });
});
