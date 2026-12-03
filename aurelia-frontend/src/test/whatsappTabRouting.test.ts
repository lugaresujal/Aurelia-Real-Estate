import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LocationProvider, useLocationContext } from '@/contexts/LocationContext';
import { buildWhatsAppUrl } from '@/lib/whatsapp';

/**
 * End-to-end tab routing: URL tab (Pune/Dubai) -> LocationContext -> actual
 * wa.me destination used by the floating button and by form submissions.
 */

let captured: { market: string; floatHref: string; formUrl: string } | null = null;

function Probe() {
  const { market, locationInfo } = useLocationContext();
  captured = {
    market,
    floatHref: locationInfo.whatsapp,
    formUrl: buildWhatsAppUrl({
      type: 'contact',
      market,
      data: { 'Full name': 'Tab Routing Test', 'Message': 'Hello from the website' },
    }),
  };
  return null;
}

function renderAt(entry: string) {
  captured = null;
  renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [entry] },
      React.createElement(LocationProvider, null, React.createElement(Probe)),
    ),
  );
  return captured!;
}

describe('Tab-wise WhatsApp destination routing', () => {
  it('Pune tab: floating button and form submission open +918623980239', () => {
    const r = renderAt('/contact-us?market=Pune');

    expect(r.market).toBe('Pune');
    expect(r.floatHref).toBe('https://wa.me/918623980239');
    expect(r.formUrl.startsWith('https://wa.me/918623980239?text=')).toBe(true);
    expect(r.formUrl).not.toContain('971585150487');
    expect(decodeURIComponent(r.formUrl)).toContain('Pune, India');
  });

  it('Dubai tab: floating button and form submission open +971585150487', () => {
    const r = renderAt('/properties?market=Dubai');

    expect(r.market).toBe('Dubai');
    expect(r.floatHref).toBe('https://wa.me/971585150487');
    expect(r.formUrl.startsWith('https://wa.me/971585150487?text=')).toBe(true);
    expect(r.formUrl).not.toContain('918623980239');
    expect(decodeURIComponent(r.formUrl)).toContain('Dubai, UAE');
  });

  it('switching tabs (Pune -> Dubai -> Pune) always selects the matching number', () => {
    const pune = renderAt('/?market=Pune');
    const dubai = renderAt('/?market=Dubai');
    const puneAgain = renderAt('/?market=Pune');

    expect(pune.formUrl.startsWith('https://wa.me/918623980239?text=')).toBe(true);
    expect(dubai.formUrl.startsWith('https://wa.me/971585150487?text=')).toBe(true);
    expect(puneAgain.formUrl.startsWith('https://wa.me/918623980239?text=')).toBe(true);
    expect(pune.floatHref).not.toBe(dubai.floatHref);
  });

  it('defaults to the Pune number when no market is selected', () => {
    const r = renderAt('/contact-us');

    expect(r.market).toBe('Pune');
    expect(r.floatHref).toBe('https://wa.me/918623980239');
    expect(r.formUrl.startsWith('https://wa.me/918623980239?text=')).toBe(true);
  });
});
