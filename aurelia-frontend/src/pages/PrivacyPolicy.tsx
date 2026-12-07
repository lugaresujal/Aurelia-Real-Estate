import React from 'react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { privacySections as defaultPrivacySections } from '@/data/privacy';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';

export default function PrivacyPolicy() {
  const { market } = useLocationContext();
  const { getPageSection } = useSiteContent();
  const page = getPageSection('privacy', market);
  const privacySections: [string, string][] =
    page?.items && page.items.length
      ? page.items.map((it) => [it.title || '', it.description || ''])
      : defaultPrivacySections;

  return (
    <>
      <InnerPageBanner
        title={page?.title || 'Privacy Policy'}
        sub="Last updated: 2026"
        crumbs={[['Home', '/'], ['Privacy Policy']]}
      />

      <section className="w sec narrow legal">
        {privacySections.map(([t, d]) => (
          <div key={t}>
            <h3>{t}</h3>
            <p>{d}</p>
          </div>
        ))}
        <p className="fine">
          Replace this placeholder with your reviewed legal policy before launch.
        </p>
      </section>
    </>
  );
}
