import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LocationProvider } from '@/contexts/LocationContext';
import { SiteContentProvider, useSiteContent } from '@/contexts/SiteContentContext';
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
});
