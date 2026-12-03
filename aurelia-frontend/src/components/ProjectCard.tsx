import React from 'react';
import { Link } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import type { Project } from '@/data/types';
import { A } from '@/lib/assets';
import { startPrice } from '@/lib/format';

// Pune developer logos
import godrejPropertiesLogo from '@/assets/developer-partners/godrej-properties.svg';
import koltePatilLogo from '@/assets/developer-partners/kolte-patil.jpg';
import rohanBuildersLogo from '@/assets/developer-partners/rohan-builders.png';
import lodhaLogo from '@/assets/developer-partners/lodha.svg';
import kalpataruLogo from '@/assets/developer-partners/kalpataru.svg';
import kohinoorGroupLogo from '@/assets/developer-partners/kohinoor-group.svg';
import anpCorpLogo from '@/assets/developer-partners/anp-corp.png';
import supremeUniversalLogo from '@/assets/developer-partners/supreme-universal.svg';
import casagrandLogo from '@/assets/developer-partners/casagrand.png';
import puravankaraLogo from '@/assets/developer-partners/puravankara.svg';
import saheelGroupLogo from '@/assets/developer-partners/saheel-group.svg';
import platinumGroupLogo from '@/assets/developer-partners/platinum-group.png';
import ceratecLogo from '@/assets/developer-partners/ceratec.png';
import ilifeLogo from '@/assets/developer-partners/ilife.png';
import kumarPropertiesLogo from '@/assets/developer-partners/kumar-properties.png';
import rahulGroupLogo from '@/assets/developer-partners/rahul-group.png';
import yashadaLogo from '@/assets/developer-partners/yashada.webp';

// Dubai developer logos
import nakheelLogo from '@/assets/developer-partners/nakheel.svg';
import binghattiLogo from '@/assets/developer-partners/binghatti.svg';
import sobhaLogo from '@/assets/developer-partners/sobha.svg';
import majidAlFuttaimLogo from '@/assets/developer-partners/majid-al-futtaim.png';
import damacLogo from '@/assets/developer-partners/damac.svg';
import emaarLogo from '@/assets/developer-partners/emaar.svg';
import danubePropertiesLogo from '@/assets/developer-partners/danube-properties.png';
import omniyatLogo from '@/assets/developer-partners/omniyat.svg';
import aziziDevelopmentsLogo from '@/assets/developer-partners/azizi-developments.png';
import irthDevelopmentLogo from '@/assets/developer-partners/irth-development.webp';
import ahsPropertiesLogo from '@/assets/developer-partners/ahs-properties.png';
import beyondDevelopmentsLogo from '@/assets/developer-partners/beyond-developments.png';
import centurionPropertiesLogo from '@/assets/developer-partners/centurion-properties.png';
import samanaDevelopersLogo from '@/assets/developer-partners/samana-developers.png';

const PUNE_PROJECT_DEV_LOGOS: Record<string, string> = {
  'Rohan Builders': rohanBuildersLogo,
  'Godrej Properties': godrejPropertiesLogo,
  Lodha: lodhaLogo,
  Kalpataru: kalpataruLogo,
  'Kohinoor Group': kohinoorGroupLogo,
  'ANP Corp': anpCorpLogo,
  'Kolte-Patil': koltePatilLogo,
  'Supreme Universal': supremeUniversalLogo,
  Casagrand: casagrandLogo,
  Puravankara: puravankaraLogo,
  'Saheel Group': saheelGroupLogo,
  'Platinum Group': platinumGroupLogo,
  Ceratec: ceratecLogo,
  iLife: ilifeLogo,
  'Kumar Properties': kumarPropertiesLogo,
  'Rahul Group': rahulGroupLogo,
  Yashada: yashadaLogo,
};

const DUBAI_PROJECT_DEV_LOGOS: Record<string, string> = {
  Nakheel: nakheelLogo,
  Binghatti: binghattiLogo,
  Sobha: sobhaLogo,
  'Majid Al Futtaim': majidAlFuttaimLogo,
  'Azizi Developments': aziziDevelopmentsLogo,
  DAMAC: damacLogo,
  Emaar: emaarLogo,
  'Danube Properties': danubePropertiesLogo,
  Omniyat: omniyatLogo,
  'IRTH Development': irthDevelopmentLogo,
  'AHS Properties': ahsPropertiesLogo,
  'Beyond Developments': beyondDevelopmentsLogo,
  'Burj Capital': centurionPropertiesLogo,
  'Samana Developers': samanaDevelopersLogo,
};

export const PROJECT_DEV_LOGOS_BY_MARKET: Record<Project['market'], Record<string, string>> = {
  Pune: PUNE_PROJECT_DEV_LOGOS,
  Dubai: DUBAI_PROJECT_DEV_LOGOS,
};

export const ProjectCard = ({ p }: { p: Project }) => {
  const logoSrc = PROJECT_DEV_LOGOS_BY_MARKET[p.market]?.[p.dev] ?? (p.logo ? A(p.logo) : null);

  return (
    <Link to={'/exclusive-projects/' + p.id} className="prc">
      <div className="prc-i">
        <img src={A(p.img)} alt={p.name} loading="lazy" />
        <span className="tag">{p.tag}</span>
        {p.sold > 0 && <span className="sold">{p.sold}% Sold</span>}
      </div>

      <div className="prc-b">
        <div className="prc-h">
          <div>
            <h3>{p.name}</h3>
            <small>
              <MapPin size={13} /> {p.loc}
            </small>
          </div>
          {logoSrc ? (
            <img className="dl" src={logoSrc} alt={p.dev} />
          ) : (
            <em className="wm">{p.dev}</em>
          )}
        </div>

        {p.sold > 0 && (
          <div className="bar">
            <i style={{ width: p.sold + '%' }} />
          </div>
        )}

        <dl>
          <div>
            <dt>Starting from</dt>
            <dd>{startPrice(p)}</dd>
          </div>
          <div>
            <dt>Completion</dt>
            <dd>{p.done}</dd>
          </div>
        </dl>
      </div>
    </Link>
  );
};