import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LocationProvider } from '@/contexts/LocationContext';
import DevelopersMarquee, {
  PUNE_DEVELOPER_LOGOS,
  DUBAI_DEVELOPER_LOGOS,
} from '@/components/home/DevelopersMarquee';
import { getDevelopers } from '@/data/developers';

function renderMarquee(market: 'Pune' | 'Dubai') {
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      { initialEntries: [`/?market=${market}`] },
      React.createElement(LocationProvider, null, React.createElement(DevelopersMarquee)),
    ),
  );
}

describe('Homepage Developer Partners Marquee Logos', () => {
  it('renders official local brand logo images for every Pune developer without Dubai logos', () => {
    const html = renderMarquee('Pune');
    const puneDevs = getDevelopers('Pune');

    expect(html).toContain('Our Pune developer partners');
    expect(html).not.toContain('class="wm');

    for (const dev of puneDevs) {
      expect(PUNE_DEVELOPER_LOGOS[dev.n]).toBeTruthy();
      expect(PUNE_DEVELOPER_LOGOS[dev.n]).not.toMatch(/^https?:\/\//);
      expect(html).toContain(`alt="${dev.n.replace('&', '&amp;')}"`);
    }

    for (const dubaiDev of getDevelopers('Dubai')) {
      expect(html).not.toContain(`alt="${dubaiDev.n}"`);
    }
  });

  it('renders official local brand logo images for every Dubai developer without Pune logos', () => {
    const html = renderMarquee('Dubai');
    const dubaiDevs = getDevelopers('Dubai');

    expect(html).toContain('Our Dubai developer partners');
    expect(html).not.toContain('class="wm');

    for (const dev of dubaiDevs) {
      expect(DUBAI_DEVELOPER_LOGOS[dev.n]).toBeTruthy();
      expect(DUBAI_DEVELOPER_LOGOS[dev.n]).not.toMatch(/^https?:\/\//);
      expect(html).toContain(`alt="${dev.n}"`);
    }

    for (const puneDev of getDevelopers('Pune')) {
      expect(html).not.toContain(`alt="${puneDev.n.replace('&', '&amp;')}"`);
    }
  });
});
