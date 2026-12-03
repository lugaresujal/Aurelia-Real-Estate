import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { projects } from '@/data/projects';
import {
  ProjectCard,
  PROJECT_DEV_LOGOS_BY_MARKET,
} from '@/components/ProjectCard';

function renderProjectCard(projectId: string) {
  const project = projects.find((p) => p.id === projectId);
  if (!project) throw new Error(`Missing project ${projectId}`);
  return renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(ProjectCard, { p: project }),
    ),
  );
}

describe('Project Card Developer Logos', () => {
  it('keeps Pune and Dubai developer logo maps strictly separated', () => {
    const puneDevs = new Set(Object.keys(PROJECT_DEV_LOGOS_BY_MARKET.Pune));
    const dubaiDevs = new Set(Object.keys(PROJECT_DEV_LOGOS_BY_MARKET.Dubai));

    for (const dev of puneDevs) {
      expect(dubaiDevs.has(dev)).toBe(false);
    }
  });

  it('renders official local developer logos for every mapped Pune project card', () => {
    const puneProjects = projects.filter((p) => p.market === 'Pune');
    expect(puneProjects.length).toBe(20);

    for (const p of puneProjects) {
      const html = renderProjectCard(p.id);
      if (p.id === 'chambers-63') {
        expect(html).toContain('<em class="wm">Chambers</em>');
        continue;
      }

      const logoSrc = PROJECT_DEV_LOGOS_BY_MARKET.Pune[p.dev];
      expect(logoSrc, `Expected Pune logo for ${p.id} (${p.dev})`).toBeTruthy();
      expect(logoSrc).not.toMatch(/^https?:\/\//);
      expect(logoSrc).not.toContain('d-godrej');
      expect(logoSrc).not.toContain('d-kolte');
      expect(html).toContain('class="dl"');
      expect(html).toContain(`alt="${p.dev}"`);
      expect(html).not.toContain('class="wm"');
    }
  });

  it('renders official local developer logos for every Dubai project card', () => {
    const dubaiProjects = projects.filter((p) => p.market === 'Dubai');
    expect(dubaiProjects.length).toBe(21);

    for (const p of dubaiProjects) {
      const html = renderProjectCard(p.id);
      const logoSrc = PROJECT_DEV_LOGOS_BY_MARKET.Dubai[p.dev];
      expect(logoSrc, `Expected Dubai logo for ${p.id} (${p.dev})`).toBeTruthy();
      expect(logoSrc).not.toMatch(/^https?:\/\//);
      expect(html).toContain('class="dl"');
      expect(html).toContain(`alt="${p.dev}"`);
      expect(html).not.toContain('class="wm"');
    }
  });
});
