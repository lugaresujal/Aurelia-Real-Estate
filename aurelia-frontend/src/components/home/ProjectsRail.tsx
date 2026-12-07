import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';

import { ProjectCard } from '@/components/ProjectCard';

const SPEED = 0.6; // px per frame (~36px/sec)

// Equal-size cards: every card sits in a fixed-width wrapper and stretches to the tallest one
const EQUAL_CARD_CSS = `
.rail { align-items: stretch !important; }
.rail > .rail-item {
  flex: 0 0 340px;
  width: 340px;
  display: flex;
  align-items: stretch;
}
.rail > .rail-item > * {
  width: 100% !important;
  min-width: 0;
  height: auto;
  flex: 1 1 auto;
}
@media (max-width: 640px) {
  .rail > .rail-item { flex-basis: 280px; width: 280px; }
}
`;

export default function ProjectsRail() {
  const { market, isPune } = useLocationContext();
  const { getProjects } = useSiteContent();
  const projectsList = getProjects(market);

  const rail = useRef<HTMLDivElement>(null);
  const paused = useRef(false);
  const pos = useRef(0);

  // width of one full set of cards (distance from first card to its duplicate)
  const loopWidth = () => {
    const el = rail.current;
    if (!el || el.children.length <= projectsList.length) return 0;
    const first = el.children[0] as HTMLElement;
    const dup = el.children[projectsList.length] as HTMLElement;
    return dup.offsetLeft - first.offsetLeft;
  };

  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    el.style.scrollSnapType = 'none';
    pos.current = el.scrollLeft;
    let raf = 0;

    const tick = () => {
      const w = loopWidth();
      if (!paused.current && w) {
        pos.current += SPEED;
        if (pos.current >= w) pos.current -= w;
        el.scrollLeft = pos.current;
      } else {
        pos.current = el.scrollLeft;
      }
      if (w && el.scrollLeft >= w) el.scrollLeft -= w;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [market, projectsList.length]);

  const pause = () => { paused.current = true; };
  const play = () => { paused.current = false; };

  return (
    <section className="w sec">
      <style>{EQUAL_CARD_CSS}</style>
      <Reveal>
        <SectionHead
          eyebrow="Off-plan"
          title={isPune ? 'Exclusive Pune off-plan projects' : 'Exclusive Dubai off-plan projects'}
          sub={
            isPune
              ? 'Hand-picked Pune developments with strong fundamentals, backed end-to-end by our team.'
              : 'Hand-picked Dubai developments with strong fundamentals, backed end-to-end by our team.'
          }
          right={
            <Link className="btn-o" to={`/exclusive-projects?market=${market}`}>
              View all projects <ArrowRight size={16} />
            </Link>
          }
        />
      </Reveal>
      <div className="rail-w">
        <div
          className="rail"
          ref={rail}
          onMouseEnter={pause}
          onMouseLeave={play}
          onTouchStart={pause}
          onTouchEnd={() => setTimeout(play, 1500)}
          onFocus={pause}
          onBlur={play}
        >
          {[...projectsList, ...projectsList].map((p, i) => (
            <div className="rail-item" key={`${market}-${p.id}-${i}`}>
              <ProjectCard p={p} />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}