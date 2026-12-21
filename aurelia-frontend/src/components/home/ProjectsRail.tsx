import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Reveal } from '@/components/ui/Reveal';
import { SectionHead } from '@/components/ui/SectionHead';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';

import { ProjectCard } from '@/components/ProjectCard';

const SPEED = 0.6; // desktop: px per frame (~36px/sec)
const MOBILE_INTERVAL = 3000; // mobile: ms between slides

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
  /* mobile: one card at a time */
  .rail { scroll-snap-type: x mandatory; -webkit-overflow-scrolling: touch; }
  .rail > .rail-item {
    flex: 0 0 100%;
    width: 100%;
    scroll-snap-align: start;
  }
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

    const mq = window.matchMedia('(max-width: 640px)');
    let cleanup = () => { };

    // ---------- DESKTOP: original continuous scroll (unchanged) ----------
    const startDesktop = () => {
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
    };

    // ---------- MOBILE: one card at a time ----------
    const startMobile = () => {
      el.style.scrollSnapType = 'x mandatory';
      el.scrollLeft = 0;

      const n = projectsList.length;
      const timer = window.setInterval(() => {
        if (paused.current || el.children.length < 2 || n === 0) return;

        const first = el.children[0] as HTMLElement;
        const second = el.children[1] as HTMLElement;
        const step = second.offsetLeft - first.offsetLeft; // card width + gap
        if (!step) return;

        let idx = Math.round(el.scrollLeft / step);

        // reached the duplicate set -> silently jump back to the real one
        if (idx >= n) {
          el.scrollTo({ left: (idx - n) * step, behavior: 'auto' });
          idx -= n;
        }
        el.scrollTo({ left: (idx + 1) * step, behavior: 'smooth' });
      }, MOBILE_INTERVAL);

      return () => window.clearInterval(timer);
    };

    const setup = () => {
      cleanup();
      el.scrollLeft = 0;
      cleanup = mq.matches ? startMobile() : startDesktop();
    };

    setup();
    mq.addEventListener('change', setup);
    return () => {
      mq.removeEventListener('change', setup);
      cleanup();
    };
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