import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  MapPin, BedDouble, Bath, Ruler, Building, Check, Phone, ArrowRight,
  Waves, Dumbbell, Trees, Baby, Users, Car, ShieldCheck, Zap, Trophy, Film, Building2,
  ChevronLeft, ChevronRight, X, Images, Play,
  CalendarDays, Clock, Video, MapPinned, CheckCircle2, Loader2, Search, ChevronDown,
} from 'lucide-react';
import InnerPageBanner from '@/components/layout/InnerPageBanner';
import { Breadcrumbs } from '@/components/ui/Breadcrumbs';
import { SectionHead } from '@/components/ui/SectionHead';
import { ListingCard } from '@/components/ListingCard';
import { MortgageCalculator } from '@/components/MortgageCalculator';
import { SITE } from '@/data/site';
import { A } from '@/lib/assets';
import { money } from '@/lib/format';
import { useLocationContext } from '@/contexts/LocationContext';
import { useSiteContent } from '@/contexts/SiteContentContext';
import { useUserAuth } from '@/contexts/UserAuthContext';
import { ApiRequestError, submitEnquiry } from '@/api/api';
import {
  buildAuthRequiredUrl,
  consumePendingFormContext,
  savePendingFormContext,
} from '@/lib/pendingAuthAction';
import BurjBinghattiJacobCoResidences from '@/assets/images/burj-binghatti-jacob-co-2.png';
import BurjBinghattiJacobCoResidences3 from '@/assets/images/burj-binghatti-jacob-co-3.png';
import BurjBinghattiJacobCoResidences4 from '@/assets/images/burj-binghatti-jacob-co-4.png';
import BurjBinghattiJacobCoResidences5 from '@/assets/images/burj-binghatti-jacob-co-5.png';
import BurjBinghattiJacobCoResidences6 from '@/assets/images/burj-binghatti-jacob-co-6.png';
import BurjBinghattiJacobCoResidences7 from '@/assets/images/burj-binghatti-jacob-co-7.png';
import BurjBinghattiJacobCoResidences8 from '@/assets/images/burj-binghatti-jacob-co-8.png';
import BurjBinghattiJacobCoResidences9 from '@/assets/images/burj-binghatti-jacob-co-9.png';
import lodhamassimoupdate1 from '@/assets/images/Lodha-Massimo-updated1.png';
import lodhamassimoupdate2 from '@/assets/images/Lodha-Massimo-updated2.png';
import lodhamassimoupdate3 from '@/assets/images/Lodha-Massimo-updated3.png';
import KohinoorKaleido from '@/assets/images/Kohinoor-Kaleido-(Phase 2)-updated1.png';
import KohinoorKaleido2 from '@/assets/images/Kohinoor-Kaleido-(Phase 2)-updated2.png';
import KohinoorKaleido3 from '@/assets/images/Kohinoor-Kaleido-(Phase 2)-updated3.png';
import KohinoorKaleido4 from '@/assets/images/Kohinoor-Kaleido-(Phase 2)-updated4.png';
import CasagrandRomanTown1 from '@/assets/images/Casagrand-Roman-Town-update1.png';
import CasagrandRomanTown2 from '@/assets/images/Casagrand-Roman-Town-update2.png';
import CasagrandRomanTown3 from '@/assets/images/Casagrand-Roman-Town-update3.png';
import CasagrandRomanTown4 from '@/assets/images/Casagrand-Roman-Town-update4.png';
import CasagrandRomanTown5 from '@/assets/images/Casagrand-Roman-Town-update5.png';
import kohinoor1 from '@/assets/images/Kohinoor-1.png';
import kohinoor2 from '@/assets/images/Kohinoor-2.png';
import kohinoor3 from '@/assets/images/Kohinoor-3.png';
import kohinoor4 from '@/assets/images/Kohinoor-4.png';
import kohinoor5 from '@/assets/images/Kohinoor-5.png';
import Platinum9WorldTower1 from '@/assets/images/Platinum9Tower1.png';
import Platinum9WorldTower2 from '@/assets/images/Platinum9Tower2.png';
import Platinum9WorldTower3 from '@/assets/images/Platinum9Tower3.png';
import Platinum9WorldTower4 from '@/assets/images/Platinum9Tower4.png';
import Platinum9WorldTower5 from '@/assets/images/Platinum9Tower5.png';
import CeratecTower1 from '@/assets/images/CeratecTower108-1.png';
import CeratecTower2 from '@/assets/images/CeratecTower108-2.png';
import CeratecTower3 from '@/assets/images/CeratecTower108-3.png';
import CeratecTower4 from '@/assets/images/CeratecTower108-4.png';

/* Imported (bundled) images for Burj Binghatti Jacob & Co Residences.
   These are already final URLs, so they are NOT passed through A(). */
const BURJ_BINGHATTI_IMAGES: string[] = [
  BurjBinghattiJacobCoResidences,
  BurjBinghattiJacobCoResidences3,
  BurjBinghattiJacobCoResidences4,
  BurjBinghattiJacobCoResidences5,
  BurjBinghattiJacobCoResidences6,
  BurjBinghattiJacobCoResidences7,
  BurjBinghattiJacobCoResidences8,
  BurjBinghattiJacobCoResidences9,
];

/* Imported (bundled) images for Lodha Massimo.
   These are already final URLs, so they are NOT passed through A(). */
const LODHA_MASSIMO_IMAGES: string[] = [
  lodhamassimoupdate1,
  lodhamassimoupdate2,
  lodhamassimoupdate3,
];

/* Imported (bundled) images for Kohinoor Kaleido (Phase 2).
   These are already final URLs, so they are NOT passed through A(). */
const KOHINOOR_KALEIDO_IMAGES: string[] = [
  KohinoorKaleido,
  KohinoorKaleido2,
  KohinoorKaleido3,
  KohinoorKaleido4,
];

/* Imported (bundled) images for Casagrand Roman Town.
   These are already final URLs, so they are NOT passed through A(). */
const CASAGRAND_ROMAN_TOWN_IMAGES: string[] = [
  CasagrandRomanTown1,
  CasagrandRomanTown2,
  CasagrandRomanTown3,
  CasagrandRomanTown4,
  CasagrandRomanTown5,
];

/* Imported (bundled) images for Kohinoor Business Tower (KBT).
   These are already final URLs, so they are NOT passed through A(). */
const KOHINOOR_BUSINESS_TOWER_IMAGES: string[] = [
  kohinoor1,
  kohinoor2,
  kohinoor3,
  kohinoor4,
  kohinoor5,
];

/* Imported (bundled) images for Platinum 9 World Tower.
   These are already final URLs, so they are NOT passed through A(). */
const PLATINUM_9_WORLD_TOWER_IMAGES: string[] = [
  Platinum9WorldTower1,
  Platinum9WorldTower2,
  Platinum9WorldTower3,
  Platinum9WorldTower4,
  Platinum9WorldTower5,
];

/* Imported (bundled) images for Ceratec Tower 108.
   These are already final URLs, so they are NOT passed through A(). */
const CERATEC_TOWER_108_IMAGES: string[] = [
  CeratecTower1,
  CeratecTower2,
  CeratecTower3,
  CeratecTower4,
];

/* Matches the listing by id or title, e.g. "burj-binghatti-jacob-co"
   or "Burj Binghatti Jacob & Co Residences". */
const isBurjBinghatti = (item: { id?: string; title?: string }) =>
  /burj[\s-]*binghatti/i.test(`${item?.id ?? ''} ${item?.title ?? ''}`);

/* Matches the listing by id or title, e.g. "lodha-massimo"
   or "Lodha Massimo". */
const isLodhaMassimo = (item: { id?: string; title?: string }) =>
  /lodha[\s-]*massimo/i.test(`${item?.id ?? ''} ${item?.title ?? ''}`);

/* Matches the listing by id or title, e.g. "kohinoor-kaleido-phase-2"
   or "Kohinoor Kaleido (Phase 2)". Id-independent, so it works even if
   the exact id stored in @/data/listings differs. */
const isKohinoorKaleido = (item: { id?: string; title?: string }) =>
  /kohinoor[\s-]*kaleido/i.test(`${item?.id ?? ''} ${item?.title ?? ''}`);

/* Matches the listing by id or title, e.g. "casagrand-roman-town"
   or "Casagrand Roman Town". Id-independent, so it works even if the
   exact id stored in @/data/listings differs. */
const isCasagrandRomanTown = (item: { id?: string; title?: string }) =>
  /casagrand[\s-]*roman[\s-]*town/i.test(`${item?.id ?? ''} ${item?.title ?? ''}`);

/* Matches the listing by id or title, e.g. "kohinoor-business-tower",
   "Kohinoor Business Tower" or "Kohinoor Business Tower (KBT)".
   Id-independent, so it works even if the exact id differs. */
const isKohinoorBusinessTower = (item: { id?: string; title?: string }) =>
  /kohinoor[\s-]*business[\s-]*tower/i.test(`${item?.id ?? ''} ${item?.title ?? ''}`);

/* Matches the listing by id or title, e.g. "platinum-9-world-tower"
   or "Platinum 9 World Tower". Id-independent, so it works even if the
   exact id stored in @/data/listings differs. */
const isPlatinum9WorldTower = (item: { id?: string; title?: string }) =>
  /platinum[\s-]*9[\s-]*world[\s-]*tower/i.test(`${item?.id ?? ''} ${item?.title ?? ''}`);

/* Matches the listing by id or title, e.g. "ceratec-tower-108",
   "Ceratec Tower 108" or "Ceratec Tower 108 (CT108)".
   Id-independent, so it works even if the exact id differs. */
const isCeratecTower108 = (item: { id?: string; title?: string }) =>
  /ceratec[\s-]*tower[\s-]*108/i.test(`${item?.id ?? ''} ${item?.title ?? ''}`);

/* All new styles are scoped under .prx so other pages are not affected.
   Colours stay the existing Aurelia gold / black / cream. */
const CSS = `
.prx{--g:#b08d3c;--g2:#d4b46a;--ink:#1e293b}

/* ---------- Title block: one load sequence ---------- */
.prx .pdh{display:flex!important;justify-content:space-between;align-items:flex-end;gap:1.5rem;flex-wrap:wrap}
.prx .pdh>*{animation:prxIn .8s cubic-bezier(.2,.7,.2,1) both}
.prx .pdh>*:nth-child(2){animation-delay:.15s}
@keyframes prxIn{from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:none}}
.prx .pdh h1{margin:.7rem 0 .6rem;line-height:1.1;max-width:20ch}
.prx .pdh p{display:flex;align-items:center;gap:.4rem;color:#64748b;margin:0}
.prx .pdh p svg{color:var(--g);flex:none}

.prx .bdg{display:flex;flex-wrap:wrap;gap:.5rem}
.prx .bdg .chip{background:var(--g);color:#fff;border:1px solid var(--g);border-radius:99px;padding:.3rem .9rem;font-size:.8rem;font-weight:600}
.prx .bdg .chip.s{background:transparent;color:var(--ink);border-color:rgba(176,141,60,.55);font-weight:500}

.prx .pdp{display:flex;flex-direction:column;gap:.2rem;text-align:right;background:#000;border-radius:14px;
  border-bottom:3px solid var(--g);padding:1rem 1.7rem;box-shadow:0 24px 44px -26px rgba(0,0,0,.6)}
.prx .pdp b{font-size:2rem;line-height:1.1;color:var(--g2);font-weight:700}
.prx .pdp small{color:rgba(255,255,255,.6);font-size:.8rem}
@media(max-width:720px){.prx .pdp{text-align:left;width:100%}}

/* ---------- Gallery (photo mosaic + lightbox) ---------- */
.prx .gx-mosaic{position:relative;display:grid;gap:.7rem;height:clamp(300px,42vw,500px);border-radius:16px;overflow:hidden}
.prx .gx-tile{position:relative;padding:0;border:0;background:#e9e4d8;cursor:pointer;overflow:hidden;display:block;min-height:0}
.prx .gx-tile img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .6s cubic-bezier(.2,.7,.2,1)}
.prx .gx-tile:hover img{transform:scale(1.06)}
.prx .gx-tile::after{content:"";position:absolute;inset:0;background:linear-gradient(180deg,transparent 60%,rgba(0,0,0,.25));opacity:0;transition:opacity .3s}
.prx .gx-tile:hover::after{opacity:1}
.prx .gx-more{position:absolute;inset:0;z-index:1;display:grid;place-items:center;background:rgba(0,0,0,.55);color:#fff;
  font-size:1.5rem;font-weight:600;letter-spacing:.02em;backdrop-filter:blur(2px)}
.prx .gx-all{position:absolute;right:1rem;bottom:1rem;z-index:2;display:inline-flex;align-items:center;gap:.5rem;
  padding:.65rem 1.1rem;border-radius:99px;border:1px solid rgba(255,255,255,.6);background:rgba(0,0,0,.72);
  color:#fff;font-weight:500;font-size:.9rem;cursor:pointer;backdrop-filter:blur(6px);transition:background .25s,border-color .25s}
.prx .gx-all:hover{background:var(--g);border-color:var(--g)}

/* layouts by number of tiles shown */
.prx .gx-m1{grid-template-columns:1fr}
.prx .gx-m2{grid-template-columns:1fr 1fr}
.prx .gx-m3{grid-template-columns:2fr 1fr;grid-template-rows:1fr 1fr}
.prx .gx-m3 .gx-tile:first-child{grid-row:1/3}
.prx .gx-m4{grid-template-columns:2fr 1fr;grid-template-rows:repeat(3,1fr)}
.prx .gx-m4 .gx-tile:first-child{grid-row:1/4}
.prx .gx-m5{grid-template-columns:2fr 1fr 1fr;grid-template-rows:1fr 1fr}
.prx .gx-m5 .gx-tile:first-child{grid-row:1/3}

@media(max-width:720px){
  .prx .gx-mosaic{height:auto}
  .prx .gx-m2,.prx .gx-m3,.prx .gx-m4,.prx .gx-m5{grid-template-columns:1fr 1fr;grid-template-rows:none}
  .prx .gx-mosaic .gx-tile{aspect-ratio:4/3}
  .prx .gx-mosaic .gx-tile:first-child{grid-column:1/3;grid-row:auto;aspect-ratio:16/10}
  .prx .gx-m1 .gx-tile{aspect-ratio:16/10}
  .prx .gx-all{right:.6rem;bottom:.6rem;font-size:.8rem;padding:.5rem .85rem}
}

/* lightbox */
.prx .gx-lb{position:fixed;inset:0;z-index:1000;background:rgba(0,0,0,.94);display:flex;flex-direction:column;
  animation:gxFade .25s ease both}
@keyframes gxFade{from{opacity:0}to{opacity:1}}
.prx .gx-lb-top{display:flex;justify-content:space-between;align-items:center;padding:1rem 1.4rem;color:#fff;font-size:.95rem}
.prx .gx-lb-top span{color:var(--g2);letter-spacing:.06em}
.prx .gx-lb-x,.prx .gx-lb-nav{display:grid;place-items:center;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);
  color:#fff;border-radius:50%;cursor:pointer;transition:background .25s,border-color .25s}
.prx .gx-lb-x{width:42px;height:42px}
.prx .gx-lb-x:hover,.prx .gx-lb-nav:hover{background:var(--g);border-color:var(--g);color:#000}
.prx .gx-lb-stage{position:relative;flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:0 4.5rem}
.prx .gx-lb-stage img{max-width:100%;max-height:100%;border-radius:10px;box-shadow:0 30px 80px -20px rgba(0,0,0,.8)}
.prx .gx-lb-nav{position:absolute;top:50%;transform:translateY(-50%);width:48px;height:48px}
.prx .gx-lb-nav.p{left:1rem}
.prx .gx-lb-nav.n{right:1rem}
.prx .gx-lb-strip{display:flex;gap:.55rem;overflow-x:auto;padding:1rem 1.2rem 1.2rem;justify-content:safe center;scrollbar-width:thin}
.prx .gx-lb-strip button{flex:none;width:84px;height:58px;padding:0;border-radius:8px;overflow:hidden;border:2px solid transparent;
  background:#222;cursor:pointer;opacity:.55;transition:opacity .25s,border-color .25s}
.prx .gx-lb-strip button.on{opacity:1;border-color:var(--g)}
.prx .gx-lb-strip img{width:100%;height:100%;object-fit:cover;display:block}
@media(max-width:720px){
  .prx .gx-lb-stage{padding:0 .5rem}
  .prx .gx-lb-nav{width:40px;height:40px}
  .prx .gx-lb-nav.p{left:.4rem}
  .prx .gx-lb-nav.n{right:.4rem}
  .prx .gx-lb-strip button{width:64px;height:46px}
}
.prx .gx-lb-stage iframe,.prx .gx-lb-stage video{max-width:100%;max-height:100%;border-radius:10px;border:0;
  width:min(100%,1100px);aspect-ratio:16/9;background:#000;box-shadow:0 30px 80px -20px rgba(0,0,0,.8)}

/* gallery video tab (only rendered when the CMS provides videos) */
.prx .gx-tabs{display:flex;gap:.6rem;flex-wrap:wrap;margin:0 0 1.2rem}
.prx .gx-tabs button{display:inline-flex;align-items:center;gap:.45rem;padding:.6rem 1.3rem;border-radius:99px;
  border:1px solid rgba(176,141,60,.45);background:transparent;color:var(--ink);font:inherit;font-weight:600;
  font-size:.9rem;cursor:pointer;transition:all .25s}
.prx .gx-tabs button:hover{border-color:var(--g);color:var(--g)}
.prx .gx-tabs button.on{background:var(--g);border-color:var(--g);color:#fff}
.prx .gx-tabs em{font-style:normal;font-size:.78rem;opacity:.75}
.prx .gx-vids{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:1.1rem}
.prx .gx-vid{position:relative;padding:0;border:0;border-radius:14px;overflow:hidden;background:#111;cursor:pointer;
  aspect-ratio:16/9;box-shadow:0 18px 36px -24px rgba(0,0,0,.5);transition:transform .3s,box-shadow .3s}
.prx .gx-vid:hover{transform:translateY(-4px);box-shadow:0 26px 44px -22px rgba(0,0,0,.6)}
.prx .gx-vid img{width:100%;height:100%;object-fit:cover;display:block;opacity:.85;transition:opacity .3s,transform .5s}
.prx .gx-vid:hover img{opacity:1;transform:scale(1.05)}
.prx .gx-play{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:58px;height:58px;border-radius:50%;
  display:grid;place-items:center;background:var(--g);color:#000;box-shadow:0 0 0 8px rgba(176,141,60,.3);transition:transform .3s}
.prx .gx-vid:hover .gx-play{transform:translate(-50%,-50%) scale(1.12)}

/* ---------- Details band ---------- */
.prx .det{background:#fff;box-shadow:0 0 0 100vmax #fff;clip-path:inset(0 -100vmax)}
.prx .det>aside{align-self:stretch}

.prx .kf{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:1rem;margin-bottom:2.2rem}
.prx .kf span{display:flex;flex-direction:column;gap:.15rem;padding:1.1rem 1.2rem;background:#faf8f3;
  border:1px solid rgba(0,0,0,.08);border-radius:14px;transition:border-color .25s,transform .25s}
.prx .kf span:hover{border-color:var(--g);transform:translateY(-3px)}
.prx .kf .prx-ic{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;margin-bottom:.5rem;
  background:rgba(176,141,60,.15);color:var(--g)}
.prx .kf em{font-style:normal;font-size:.78rem;color:#64748b}
.prx .kf b{font-size:1.05rem;color:var(--ink);font-weight:600}

.prx .det h2{position:relative;margin:2.6rem 0 1.1rem;padding-bottom:.8rem}
.prx .det h2::after{content:"";position:absolute;left:0;bottom:0;width:44px;height:3px;border-radius:2px;background:var(--g)}
.prx .det .kf+h2{margin-top:.6rem}
.prx .det>div>p{line-height:1.85;max-width:70ch;color:#334155}

/* amenities */
.prx .am{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:.9rem}
.prx .am>div{display:flex;align-items:center;gap:.85rem;padding:.9rem 1.1rem;background:#faf8f3;border:1px solid rgba(0,0,0,.08);
  border-radius:12px;font-weight:500;color:var(--ink);transition:border-color .25s,transform .25s}
.prx .am>div:hover{border-color:var(--g);transform:translateY(-3px)}
.prx .am .prx-ai{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;
  background:rgba(176,141,60,.14);color:var(--g);transition:all .25s}
.prx .am>div:hover .prx-ai{background:var(--g);color:#fff}

/* mortgage calculator wrapper */
.prx .prx-calc{padding:1.5rem;background:#faf8f3;border:1px solid rgba(176,141,60,.35);border-radius:16px}

/* ---------- Visit booking box ---------- */
.prx .det aside .box{position:sticky;top:130px;max-height:calc(100vh - 150px);overflow-y:auto;scrollbar-width:thin;
  background:#fff;border-radius:16px;border-top:4px solid var(--g);padding:1.7rem;
  box-shadow:0 30px 60px -30px rgba(0,0,0,.45)}
.prx .det aside .box>small{color:#64748b}
.prx .det aside .box>h3{margin:.2rem 0 1.2rem;font-size:2.1rem;line-height:1.1;color:var(--g)}
.prx .agent{display:flex;align-items:center;gap:.9rem;padding:0 0 1.2rem;margin-bottom:1.2rem;border-bottom:1px dashed rgba(0,0,0,.18)}
.prx .agent>span{flex:none;width:48px;height:48px;border-radius:50%;display:grid;place-items:center;
  background:#000;color:var(--g2);font-weight:700;font-size:1.1rem;box-shadow:0 0 0 3px #fff,0 0 0 4px var(--g)}
.prx .agent>div{display:flex;flex-direction:column;gap:.15rem}
.prx .agent b{color:var(--ink);font-size:.98rem}
.prx .agent a{color:var(--g);text-decoration:none;font-weight:500;font-size:.92rem}
.prx .agent a:hover{text-decoration:underline}
.prx .det aside .box h4{margin:0 0 .2rem}

/* visit form */
.prx .vf{display:flex;flex-direction:column;gap:1rem;margin-top:.9rem}
.prx .vf .vf-prop{display:flex;align-items:center;gap:.55rem;padding:.6rem .75rem;
  border:1px solid rgba(0,0,0,.08);border-radius:12px;background:#faf8f3}
.prx .vf .vf-prop svg{flex:none;color:#ea6a1f}
.prx .vf .vf-prop b{font-size:.92rem;color:#141414}
.prx .vf .vf-prop em{font-style:normal;margin-left:.45rem;font-size:.8rem;color:#64748b}
.prx .vf .vf-l{display:block;margin:0 0 .4rem;font-weight:600;font-size:.88rem;color:#3f3f46}
.prx .vf .vf-l em{font-style:normal;font-weight:400;color:#94a3b8}
.prx .vf input,.prx .vf select,.prx .vf textarea{width:100%;box-sizing:border-box;font:inherit;font-size:.95rem;color:var(--ink);
  background:#fff;border:1px solid rgba(0,0,0,.14);border-radius:12px;padding:.8rem 1rem;outline:none;
  transition:border-color .2s,box-shadow .2s}
.prx .vf textarea{resize:vertical;min-height:84px}
.prx .vf input:focus,.prx .vf select:focus,.prx .vf textarea:focus{border-color:var(--g);box-shadow:0 0 0 3px rgba(176,141,60,.18)}
.prx .vf input.bad,.prx .vf select.bad{border-color:#dc2626}
.prx .vf .vf-e{display:block;margin-top:.3rem;color:#b91c1c;font-size:.78rem}
.prx .vf .box-e{margin:0;padding:.6rem .8rem;background:#fef2f2;border-radius:10px}
.prx .vf-two{display:grid;grid-template-columns:1fr 1fr;gap:.7rem}
.prx .vf-row{display:grid;grid-template-columns:112px 1fr;gap:.6rem}
.prx .vf-seg{display:grid;grid-template-columns:1fr 1fr;gap:.5rem}
.prx .vf-seg button{display:flex;align-items:center;justify-content:center;gap:.45rem;padding:.7rem;border-radius:12px;cursor:pointer;
  font:inherit;font-weight:600;font-size:.9rem;color:var(--ink);background:#faf8f3;border:1px solid rgba(0,0,0,.12);
  transition:all .25s}
.prx .vf-seg button:hover{border-color:var(--g)}
.prx .vf-seg button.on{background:#000;color:var(--g2);border-color:var(--g)}
.prx .vf-step{display:inline-flex;align-items:center;gap:1rem;padding:.3rem;border:1px solid rgba(0,0,0,.14);border-radius:99px}
.prx .vf-step button{width:34px;height:34px;border-radius:50%;border:0;background:#faf8f3;color:var(--ink);font-size:1.2rem;
  line-height:1;cursor:pointer;transition:background .2s,color .2s}
.prx .vf-step button:hover{background:var(--g);color:#fff}
.prx .vf-step b{min-width:1.5rem;text-align:center}
.prx .vf-btn{display:flex;align-items:center;justify-content:center;gap:.5rem;width:100%;padding:.95rem;border-radius:12px;
  border:1px solid var(--g);background:#0d0d0d;color:#fff;font:inherit;font-weight:600;cursor:pointer;transition:background .25s,color .25s}
.prx .vf-btn:hover:not(:disabled){background:var(--g);color:#000}
.prx .vf-btn:disabled{opacity:.7;cursor:progress}
.prx .vf-spin{animation:vfSpin 1s linear infinite}
@keyframes vfSpin{to{transform:rotate(360deg)}}

/* country picker */
.prx .vf-cp{position:relative}
.prx .vf-cb{display:flex;align-items:center;justify-content:space-between;gap:.4rem;width:100%;height:100%;box-sizing:border-box;
  padding:.7rem .7rem;font:inherit;font-size:.95rem;font-weight:600;color:var(--ink);background:#fff;
  border:1px solid rgba(0,0,0,.14);border-radius:12px;cursor:pointer;transition:border-color .2s,box-shadow .2s}
.prx .vf-cb:hover,.prx .vf-cb.open{border-color:#ea6a1f;box-shadow:0 0 0 3px rgba(234,106,31,.15)}
.prx .vf-cb svg{flex:none;color:#475569;transition:transform .2s}
.prx .vf-cb.open svg{transform:rotate(180deg)}
.prx .vf-flag{width:28px;height:20px;object-fit:cover;border-radius:3px;box-shadow:0 0 0 1px rgba(0,0,0,.12);flex:none;background:#eee}
.prx .vf-pop{position:absolute;z-index:30;top:calc(100% + .5rem);left:0;width:310px;max-width:calc(100vw - 2.5rem);background:#fff;
  border:1px solid rgba(0,0,0,.1);border-radius:16px;box-shadow:0 24px 50px -16px rgba(0,0,0,.35);overflow:hidden}
.prx .vf-cs{position:relative;margin:.7rem}
.prx .vf-cs svg{position:absolute;left:.95rem;top:50%;transform:translateY(-50%);color:#64748b;pointer-events:none}
.prx .vf .vf-cs input{padding:.7rem 1rem .7rem 2.7rem;border:1.5px solid #ea6a1f;border-radius:99px;box-shadow:none}
.prx .vf .vf-cs input:focus{box-shadow:0 0 0 3px rgba(234,106,31,.15);border-color:#ea6a1f}
.prx .vf-cl{position:relative;max-height:260px;overflow-y:auto;margin:0;padding:.3rem .5rem .6rem;list-style:none;
  border-top:1px solid rgba(0,0,0,.08);scrollbar-width:thin}
.prx .vf-ci{display:flex;align-items:center;gap:.8rem;padding:.6rem .7rem;border-radius:10px;cursor:pointer;color:var(--ink)}
.prx .vf-ci:hover{background:#faf8f3}
.prx .vf-cn{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.prx .vf-ci em{font-style:normal;color:#64748b;font-size:.9rem}
.prx .vf-ci.on{background:#fff1e8;font-weight:700}
.prx .vf-ci.on svg{flex:none;color:#ea6a1f}
.prx .vf-none{padding:1rem;text-align:center;color:#64748b}
.prx .vf-ph{position:relative}
.prx .vf-ph>svg{position:absolute;left:.95rem;top:50%;transform:translateY(-50%);color:#ea6a1f;pointer-events:none}
.prx .vf .vf-ph input{padding-left:2.7rem}

/* success state */
.prx .vf-ok{display:flex;flex-direction:column;align-items:center;text-align:center;gap:.5rem;padding:1.4rem .5rem .6rem}
.prx .vf-ok>svg{color:var(--g)}
.prx .vf-ok h4{margin:.3rem 0 0;font-size:1.25rem}
.prx .vf-ok p{margin:0;color:#475569}
.prx .vf-sum{display:flex;flex-direction:column;gap:.45rem;margin:.6rem 0;padding:.9rem 1.2rem;background:#faf8f3;
  border:1px solid rgba(176,141,60,.35);border-radius:12px;font-weight:600;color:var(--ink)}
.prx .vf-sum span{display:flex;align-items:center;gap:.5rem}
.prx .vf-sum svg{color:var(--g);flex:none}
.prx .vf-link{margin-top:.6rem;background:none;border:0;color:var(--g);font:inherit;font-weight:600;cursor:pointer;text-decoration:underline}

/* ---------- Mobile sticky CTA ---------- */
.prx .prx-mcta{display:none}
@media(max-width:720px){
  .prx{padding-bottom:70px}
  .prx .prx-mcta{display:flex;position:fixed;left:0;right:0;bottom:0;z-index:50;gap:.6rem;padding:.7rem 1rem;
    background:#000;border-top:1px solid rgba(176,141,60,.5)}
  .prx .prx-mcta button,.prx .prx-mcta a{flex:1;display:flex;align-items:center;justify-content:center;gap:.4rem;
    padding:.8rem;border-radius:8px;font-weight:600;font-size:.95rem;text-decoration:none;border:0;cursor:pointer}
  .prx .prx-mcta button{background:var(--g);color:#000}
  .prx .prx-mcta a{background:transparent;color:var(--g2);border:1px solid var(--g)}
  .prx .det aside .box{position:static;max-height:none}
  .prx .vf-two{grid-template-columns:1fr}
}

@media(prefers-reduced-motion:reduce){
  .prx *,.prx *::before{animation:none!important;transition:none!important}
}
`;

const amenityIcon = (name: string) => {
  const n = name.toLowerCase();
  const sz = 18;
  if (/pool|swim|spa|jacuzzi/.test(n)) return <Waves size={sz} />;
  if (/gym|fitness|yoga|health/.test(n)) return <Dumbbell size={sz} />;
  if (/garden|park|jog|tree|green|landscap|walk/.test(n)) return <Trees size={sz} />;
  if (/kid|child|play|creche/.test(n)) return <Baby size={sz} />;
  if (/club|party|hall|lounge|banquet|community|social/.test(n)) return <Users size={sz} />;
  if (/park(ing)?|ev |charging|car/.test(n)) return <Car size={sz} />;
  if (/secur|cctv|gate|safe|fire/.test(n)) return <ShieldCheck size={sz} />;
  if (/power|backup|solar|energy|lift|elevator/.test(n)) return <Zap size={sz} />;
  if (/sport|court|tennis|cricket|badminton|basket|squash|game/.test(n)) return <Trophy size={sz} />;
  if (/theatre|theater|cinema|movie/.test(n)) return <Film size={sz} />;
  if (/tower|building|sky|terrace|deck|library|co-?work/.test(n)) return <Building2 size={sz} />;
  return <Check size={sz} />;
};
/* ====================================================================
   Photo gallery: 1 big + up to 4 small tiles in an equal-height grid,
   "+N" overlay on the last tile, and a full-screen lightbox
   (arrows, keyboard, thumbnails) for the rest.
   CMS-uploaded videos get their own tab + lightbox playback (same
   pattern as the project gallery) and only render when provided.
   ==================================================================== */
type GMedia = { kind: 'img' | 'yt' | 'file'; src: string; thumb?: string };

const ytIdOf = (v: string) => {
  const m = v.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);
  if (m) return m[1];
  return /^[\w-]{11}$/.test(v) ? v : null;
};

const toVideoMedia = (v: unknown): GMedia | null => {
  const o = v as any;
  const raw: string = typeof v === 'string' ? v : o?.url || o?.src || o?.id || '';
  if (!raw) return null;
  const id = ytIdOf(raw);
  if (id) {
    return {
      kind: 'yt',
      src: `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`,
      thumb: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
    };
  }
  return { kind: 'file', src: A(raw) };
};

function PropertyGallery({
  imgs,
  rawImgs,
  videos,
  alt,
}: {
  imgs: string[];
  /** Already-resolved image URLs (e.g. imported assets). Shown first, not passed through A(). */
  rawImgs?: string[];
  videos?: unknown[];
  alt: string;
}) {
  const photoUrls = Array.from(
    new Set([...(rawImgs || []), ...(imgs || []).map((s) => A(s))].filter(Boolean))
  );
  const photos: GMedia[] = photoUrls.map((src) => ({ kind: 'img', src, thumb: src }));
  const vids: GMedia[] = (videos || []).map(toVideoMedia).filter(Boolean) as GMedia[];
  const [tab, setTab] = useState<'photos' | 'videos'>('photos');
  const [lb, setLb] = useState<number | null>(null);

  const showVideos = vids.length > 0 && (photos.length === 0 || tab === 'videos');
  const list = showVideos ? vids : photos;

  const close = useCallback(() => setLb(null), []);
  const step = useCallback(
    (d: number) =>
      setLb((i) => (i === null || !list.length ? i : (i + d + list.length) % list.length)),
    [list.length],
  );

  // keyboard + body scroll lock while lightbox is open
  useEffect(() => {
    if (lb === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);

    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [lb, close, step]);

  if (!photos.length && !vids.length) return null;

  const shown = photos.slice(0, 5);
  const extra = photos.length - shown.length;
  const cur = lb !== null ? list[lb] : null;

  return (
    <>
      {vids.length > 0 && photos.length > 0 && (
        <div className="gx-tabs">
          <button className={tab === 'photos' ? 'on' : ''} onClick={() => { setTab('photos'); setLb(null); }}>
            <Images size={16} /> Photos <em>{photos.length}</em>
          </button>
          <button className={tab === 'videos' ? 'on' : ''} onClick={() => { setTab('videos'); setLb(null); }}>
            <Play size={16} /> Videos <em>{vids.length}</em>
          </button>
        </div>
      )}

      {!showVideos && photos.length > 0 && (
        <div className={`gx-mosaic gx-m${shown.length}`}>
          {shown.map((m, i) => (
            <button
              key={m.src + i}
              className="gx-tile"
              onClick={() => setLb(i)}
              aria-label={`Open photo ${i + 1}`}
            >
              <img src={m.src} alt={`${alt} ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} />
              {i === shown.length - 1 && extra > 0 && <span className="gx-more">+{extra}</span>}
            </button>
          ))}
          {photos.length > 1 && (
            <button className="gx-all" onClick={() => setLb(0)}>
              <Images size={16} /> View all {photos.length} photos
            </button>
          )}
        </div>
      )}

      {showVideos && (
        <div className="gx-vids">
          {vids.map((m, i) => (
            <button key={m.src + i} className="gx-vid" onClick={() => setLb(i)} aria-label={`Play video ${i + 1}`}>
              {m.thumb && <img src={m.thumb} alt={`${alt} video ${i + 1}`} loading="lazy" />}
              <span className="gx-play">
                <Play size={22} fill="currentColor" />
              </span>
            </button>
          ))}
        </div>
      )}

      {cur && lb !== null && (
        <div
          className="gx-lb"
          role="dialog"
          aria-modal="true"
          aria-label={`${alt} gallery`}
          onClick={(e) => e.target === e.currentTarget && close()}
        >
          <div className="gx-lb-top" onClick={(e) => e.stopPropagation()}>
            <span>
              {alt} · {lb + 1} / {list.length}
            </span>
            <button className="gx-lb-x" onClick={close} aria-label="Close">
              <X size={20} />
            </button>
          </div>

          <div className="gx-lb-stage" onClick={(e) => e.target === e.currentTarget && close()}>
            {list.length > 1 && (
              <button className="gx-lb-nav p" onClick={() => step(-1)} aria-label="Previous">
                <ChevronLeft size={24} />
              </button>
            )}

            {cur.kind === 'img' && <img key={cur.src} src={cur.src} alt={`${alt} ${lb + 1}`} />}
            {cur.kind === 'yt' && (
              <iframe
                key={cur.src}
                src={cur.src}
                title={`${alt} video`}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
              />
            )}
            {cur.kind === 'file' && <video key={cur.src} src={cur.src} controls autoPlay playsInline />}

            {list.length > 1 && (
              <button className="gx-lb-nav n" onClick={() => step(1)} aria-label="Next">
                <ChevronRight size={24} />
              </button>
            )}
          </div>

          {list.length > 1 && (
            <div className="gx-lb-strip" onClick={(e) => e.stopPropagation()}>
              {list.map((m, i) => (
                <button
                  key={m.src + i}
                  className={i === lb ? 'on' : ''}
                  onClick={() => setLb(i)}
                  aria-label={`Go to ${i + 1}`}
                >
                  {m.thumb && <img src={m.thumb} alt="" loading="lazy" />}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}

/* ====================================================================
   Site-visit booking form (date, time, visit type) - Pune + Dubai
   ==================================================================== */
type VisitPayload = {
  listingId: string;
  propertyOrProject: string;
  market: string;
  name: string;
  email: string;
  phone: string;
  visitMode: 'In-person' | 'Video tour';
  date: string; // YYYY-MM-DD
  time: string; // e.g. "10:30 AM"
  guests: number;
  message: string;
};

/* ------------------------------------------------------------------
   SUBMIT (sirf visit form ke liye - purana EnquiryForm / uska WhatsApp
   + email integration yahan touch nahi hota).
   1) WhatsApp message (existing behaviour) - pehle khulta hai taaki
      browser popup allow kare.
   2) Existing backend POST {VITE_API_URL}/enquiries (type
      schedule-visit) - enquiry save hoti hai aur India/Dubai team ko
      notification email jaata hai (wahi integration jo har website
      form use karta hai).
   ------------------------------------------------------------------ */
async function sendVisitRequest(payload: VisitPayload, whatsapp?: string): Promise<void> {
  const num = (whatsapp || '').replace(/\D/g, '');
  if (num) {
    const text = [
      `Site visit request - ${payload.propertyOrProject}`,
      `Type: ${payload.visitMode}`,
      `Date: ${payload.date}`,
      `Time: ${payload.time}`,
      payload.visitMode === 'In-person' ? `Visitors: ${payload.guests}` : '',
      `Name: ${payload.name}`,
      `Email: ${payload.email}`,
      `Phone: ${payload.phone}`,
      payload.message ? `Notes: ${payload.message}` : '',
    ]
      .filter(Boolean)
      .join('\n');
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  }

  await submitEnquiry(
    'schedule-visit',
    {
      'Full name': payload.name,
      Email: payload.email,
      Phone: payload.phone,
      ...(payload.message ? { Message: payload.message } : {}),
      'Preferred visit date': payload.date,
      'Preferred visit time': payload.time,
      'Visit mode': payload.visitMode,
      ...(payload.visitMode === 'In-person'
        ? { 'Number of visitors': String(payload.guests) }
        : {}),
    },
    {
      market: payload.market,
      country: payload.market === 'Pune' ? 'India' : 'Dubai',
      propertyOrProject: payload.propertyOrProject,
      contentId: payload.listingId,
    },
  );
}

/* All countries (flag + dial code). First 7 are pinned on top (Gulf + India),
   rest follow alphabetically. Flags are images (emoji flags do not render on Windows). */
const COUNTRY_RAW = `ae|United Arab Emirates|971
sa|Saudi Arabia|966
qa|Qatar|974
kw|Kuwait|965
bh|Bahrain|973
om|Oman|968
in|India|91
af|Afghanistan|93
al|Albania|355
dz|Algeria|213
as|American Samoa|1684
ad|Andorra|376
ao|Angola|244
ai|Anguilla|1264
ag|Antigua and Barbuda|1268
ar|Argentina|54
am|Armenia|374
aw|Aruba|297
au|Australia|61
at|Austria|43
az|Azerbaijan|994
bs|Bahamas|1242
bd|Bangladesh|880
bb|Barbados|1246
by|Belarus|375
be|Belgium|32
bz|Belize|501
bj|Benin|229
bm|Bermuda|1441
bt|Bhutan|975
bo|Bolivia|591
ba|Bosnia and Herzegovina|387
bw|Botswana|267
br|Brazil|55
vg|British Virgin Islands|1284
bn|Brunei|673
bg|Bulgaria|359
bf|Burkina Faso|226
bi|Burundi|257
kh|Cambodia|855
cm|Cameroon|237
ca|Canada|1
cv|Cape Verde|238
ky|Cayman Islands|1345
cf|Central African Republic|236
td|Chad|235
cl|Chile|56
cn|China|86
co|Colombia|57
km|Comoros|269
cd|Congo (DRC)|243
cg|Congo (Republic)|242
ck|Cook Islands|682
cr|Costa Rica|506
ci|Côte d'Ivoire|225
hr|Croatia|385
cu|Cuba|53
cw|Curaçao|599
cy|Cyprus|357
cz|Czech Republic|420
dk|Denmark|45
dj|Djibouti|253
dm|Dominica|1767
do|Dominican Republic|1809
ec|Ecuador|593
eg|Egypt|20
sv|El Salvador|503
gq|Equatorial Guinea|240
er|Eritrea|291
ee|Estonia|372
sz|Eswatini|268
et|Ethiopia|251
fk|Falkland Islands|500
fo|Faroe Islands|298
fj|Fiji|679
fi|Finland|358
fr|France|33
gf|French Guiana|594
pf|French Polynesia|689
ga|Gabon|241
gm|Gambia|220
ge|Georgia|995
de|Germany|49
gh|Ghana|233
gi|Gibraltar|350
gr|Greece|30
gl|Greenland|299
gd|Grenada|1473
gp|Guadeloupe|590
gu|Guam|1671
gt|Guatemala|502
gg|Guernsey|44
gn|Guinea|224
gw|Guinea-Bissau|245
gy|Guyana|592
ht|Haiti|509
hn|Honduras|504
hk|Hong Kong|852
hu|Hungary|36
is|Iceland|354
id|Indonesia|62
ir|Iran|98
iq|Iraq|964
ie|Ireland|353
im|Isle of Man|44
il|Israel|972
it|Italy|39
jm|Jamaica|1876
jp|Japan|81
je|Jersey|44
jo|Jordan|962
kz|Kazakhstan|7
ke|Kenya|254
ki|Kiribati|686
xk|Kosovo|383
kg|Kyrgyzstan|996
la|Laos|856
lv|Latvia|371
lb|Lebanon|961
ls|Lesotho|266
lr|Liberia|231
ly|Libya|218
li|Liechtenstein|423
lt|Lithuania|370
lu|Luxembourg|352
mo|Macau|853
mg|Madagascar|261
mw|Malawi|265
my|Malaysia|60
mv|Maldives|960
ml|Mali|223
mt|Malta|356
mh|Marshall Islands|692
mq|Martinique|596
mr|Mauritania|222
mu|Mauritius|230
mx|Mexico|52
fm|Micronesia|691
md|Moldova|373
mc|Monaco|377
mn|Mongolia|976
me|Montenegro|382
ms|Montserrat|1664
ma|Morocco|212
mz|Mozambique|258
mm|Myanmar|95
na|Namibia|264
nr|Nauru|674
np|Nepal|977
nl|Netherlands|31
nc|New Caledonia|687
nz|New Zealand|64
ni|Nicaragua|505
ne|Niger|227
ng|Nigeria|234
nu|Niue|683
kp|North Korea|850
mk|North Macedonia|389
mp|Northern Mariana Islands|1670
no|Norway|47
pk|Pakistan|92
pw|Palau|680
ps|Palestine|970
pa|Panama|507
pg|Papua New Guinea|675
py|Paraguay|595
pe|Peru|51
ph|Philippines|63
pl|Poland|48
pt|Portugal|351
pr|Puerto Rico|1787
re|Réunion|262
ro|Romania|40
ru|Russia|7
rw|Rwanda|250
kn|Saint Kitts and Nevis|1869
lc|Saint Lucia|1758
vc|Saint Vincent and the Grenadines|1784
ws|Samoa|685
sm|San Marino|378
st|São Tomé and Príncipe|239
sn|Senegal|221
rs|Serbia|381
sc|Seychelles|248
sl|Sierra Leone|232
sg|Singapore|65
sk|Slovakia|421
si|Slovenia|386
sb|Solomon Islands|677
so|Somalia|252
za|South Africa|27
kr|South Korea|82
ss|South Sudan|211
es|Spain|34
lk|Sri Lanka|94
sd|Sudan|249
sr|Suriname|597
se|Sweden|46
ch|Switzerland|41
sy|Syria|963
tw|Taiwan|886
tj|Tajikistan|992
tz|Tanzania|255
th|Thailand|66
tl|Timor-Leste|670
tg|Togo|228
to|Tonga|676
tt|Trinidad and Tobago|1868
tn|Tunisia|216
tr|Turkey|90
tm|Turkmenistan|993
tc|Turks and Caicos Islands|1649
tv|Tuvalu|688
ug|Uganda|256
ua|Ukraine|380
gb|United Kingdom|44
us|United States|1
uy|Uruguay|598
uz|Uzbekistan|998
vu|Vanuatu|678
va|Vatican City|379
ve|Venezuela|58
vn|Vietnam|84
ye|Yemen|967
zm|Zambia|260
zw|Zimbabwe|263`;

const COUNTRIES: { iso: string; name: string; dial: string }[] = COUNTRY_RAW.split('\n').map((line) => {
  const [iso, name, dial] = line.split('|');
  return { iso, name, dial };
});

const Flag = ({ iso }: { iso: string }) => (
  <img
    className="vf-flag"
    src={`https://flagcdn.com/w40/${iso}.png`}
    srcSet={`https://flagcdn.com/w80/${iso}.png 2x`}
    width={28}
    height={20}
    alt=""
    loading="lazy"
  />
);

function CountryPicker({ value, onChange }: { value: string; onChange: (iso: string) => void }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const cur = COUNTRIES.find((c) => c.iso === value) || COUNTRIES[0];

  const list = useMemo(() => {
    const s = q.trim().toLowerCase().replace(/^\+/, '');
    if (!s) return COUNTRIES;
    return COUNTRIES.filter((c) => c.name.toLowerCase().includes(s) || c.dial.startsWith(s) || c.iso === s);
  }, [q]);

  // outside click + Esc to close, focus search, scroll selected into view
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    const t = window.setTimeout(() => {
      searchRef.current?.focus({ preventScroll: true });
      const el = listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]');
      if (el && listRef.current) listRef.current.scrollTop = Math.max(0, el.offsetTop - 80);
    }, 0);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
      window.clearTimeout(t);
    };
  }, [open]);

  const pick = (iso: string) => {
    onChange(iso);
    setOpen(false);
    setQ('');
  };

  return (
    <div className="vf-cp" ref={wrapRef}>
      <button
        type="button"
        className={`vf-cb${open ? ' open' : ''}`}
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Country code"
      >
        <Flag iso={cur.iso} />
        <span>+{cur.dial}</span>
        <ChevronDown size={16} />
      </button>

      {open && (
        <div className="vf-pop">
          <div className="vf-cs">
            <Search size={17} />
            <input
              ref={searchRef}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search country or code"
              aria-label="Search country or code"
            />
          </div>
          <ul className="vf-cl" role="listbox" ref={listRef}>
            {list.map((c) => (
              <li
                key={c.iso}
                role="option"
                aria-selected={c.iso === value}
                className={`vf-ci${c.iso === value ? ' on' : ''}`}
                onClick={() => pick(c.iso)}
              >
                <Flag iso={c.iso} />
                <span className="vf-cn">{c.name}</span>
                <em>+{c.dial}</em>
                {c.iso === value && <Check size={16} />}
              </li>
            ))}
            {!list.length && <li className="vf-none">No country found</li>}
          </ul>
        </div>
      )}
    </div>
  );
}

/* 10:00 AM – 6:30 PM, every 30 minutes */
const SLOTS = (() => {
  const out: { label: string; mins: number }[] = [];
  for (let m = 10 * 60; m <= 18 * 60 + 30; m += 30) {
    const h24 = Math.floor(m / 60);
    const mm = m % 60;
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    out.push({ label: `${h12}:${mm === 0 ? '00' : mm} ${h24 >= 12 ? 'PM' : 'AM'}`, mins: m });
  }
  return out;
})();

const pad = (n: number) => String(n).padStart(2, '0');
const toISO = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const prettyDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

type Props = {
  listingId: string;
  title: string;
  loc: string;
  market: string; // 'Pune' | 'Dubai'
  whatsapp?: string; // consultant number for this market
};

function VisitBookingForm({ listingId, title, loc, market, whatsapp }: Props) {
  const { isAuthenticated } = useUserAuth();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const formKey = `visit:${listingId}`;
  const isPune = market === 'Pune';
  const today = useMemo(() => new Date(), []);
  const minDate = toISO(today);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [iso, setIso] = useState(isPune ? 'in' : 'ae');
  const dial = `+${(COUNTRIES.find((c) => c.iso === iso) || COUNTRIES[0]).dial}`;
  const [phone, setPhone] = useState('');
  const [mode, setMode] = useState<'In-person' | 'Video tour'>('In-person');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [guests, setGuests] = useState(1);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [serverErr, setServerErr] = useState('');
  const [done, setDone] = useState<VisitPayload | null>(null);

  useEffect(() => {
    if (!isAuthenticated) return;
    const pending = consumePendingFormContext(formKey);
    if (!pending) return;

    const vs = pending.visitState;
    if (vs) {
      if (vs.mode) setMode(vs.mode);
      if (vs.date) setDate(vs.date);
      if (vs.time) setTime(vs.time);
      if (typeof vs.guests === 'number') setGuests(vs.guests);
      if (vs.iso) setIso(vs.iso);
      if (vs.phone !== undefined) setPhone(vs.phone);
      if (vs.name !== undefined) setName(vs.name);
      if (vs.email !== undefined) setEmail(vs.email);
      if (vs.message !== undefined) setMessage(vs.message);
    }

    if (typeof document !== 'undefined') {
      requestAnimationFrame(() => {
        document
          .getElementById(pending.sectionId || 'book-visit')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
  }, [isAuthenticated, formKey]);

  const nowMins = today.getHours() * 60 + today.getMinutes();
  const slotDisabled = (mins: number) => date === minDate && mins <= nowMins + 60; // today: at least 1h ahead

  const validate = () => {
    const e: Record<string, string> = {};
    if (name.trim().length < 2) e.name = 'Please enter your full name';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) e.email = 'Enter a valid email address';
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 12) e.phone = 'Enter a valid phone number';
    if (!date) e.date = 'Choose a visit date';
    else if (date < minDate) e.date = 'Date cannot be in the past';
    if (!time) e.time = 'Choose a time slot';
    const msg = message.trim();
    if (msg && msg.length < 5) e.message = 'Notes must be at least 5 characters, or leave blank';
    return e;
  };

  const redirectVisitToAuth = () => {
    const returnTo = `${pathname}${search}`;
    savePendingFormContext({
      formKey,
      returnTo,
      sectionId: 'book-visit',
      visitState: { mode, date, time, guests, iso, phone, name, email, message },
    });
    navigate(buildAuthRequiredUrl(returnTo));
  };

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!isAuthenticated) {
      redirectVisitToAuth();
      return;
    }

    const e = validate();
    setErrors(e);
    setServerErr('');
    if (Object.keys(e).length) return;

    const payload: VisitPayload = {
      listingId,
      propertyOrProject: `${title} (${loc})`,
      market,
      name: name.trim(),
      email: email.trim(),
      phone: `${dial} ${phone.replace(/\D/g, '')}`,
      visitMode: mode,
      date,
      time,
      guests,
      message: message.trim(),
    };

    try {
      setBusy(true);
      await sendVisitRequest(payload, whatsapp);
      setDone(payload);
    } catch (err: any) {
      if (err instanceof ApiRequestError && err.status === 401) {
        redirectVisitToAuth();
        return;
      }
      setServerErr(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const reset = () => {
    setDone(null);
    setDate('');
    setTime('');
    setMessage('');
  };

  if (done) {
    return (
      <div className="vf-ok" role="status">
        <CheckCircle2 size={44} />
        <h4>Visit request received</h4>
        <p>
          {done.visitMode === 'Video tour' ? 'Video tour' : 'Site visit'} for <b>{title}</b>
        </p>
        <div className="vf-sum">
          <span>
            <CalendarDays size={16} /> {prettyDate(done.date)}
          </span>
          <span>
            <Clock size={16} /> {done.time}
          </span>
        </div>
        <p className="fine">Our consultant will confirm your slot shortly.</p>
        <button type="button" className="vf-link" onClick={reset}>
          Book another visit
        </button>
      </div>
    );
  }

  return (
    <form className="vf" onSubmit={submit} noValidate>
      <p className="vf-prop">
        <Building size={16} />
        <span>
          <b>{title}</b>
          {loc && <em>{loc}</em>}
        </span>
      </p>

      <div>
        <span className="vf-l">Visit type</span>
        <div className="vf-seg">
          <button type="button" className={mode === 'In-person' ? 'on' : ''} onClick={() => setMode('In-person')}>
            <MapPinned size={16} /> In-person
          </button>
          <button type="button" className={mode === 'Video tour' ? 'on' : ''} onClick={() => setMode('Video tour')}>
            <Video size={16} /> Video tour
          </button>
        </div>
      </div>

      <div className="vf-two">
        <div>
          <label className="vf-l" htmlFor="vf-date">
            Preferred date
          </label>
          <input
            id="vf-date"
            type="date"
            min={minDate}
            value={date}
            onChange={(e) => {
              setDate(e.target.value);
              setTime('');
            }}
            className={errors.date ? 'bad' : ''}
          />
          {errors.date && <small className="vf-e">{errors.date}</small>}
        </div>
        <div>
          <label className="vf-l" htmlFor="vf-time">
            Preferred time
          </label>
          <select
            id="vf-time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className={errors.time ? 'bad' : ''}
          >
            <option value="">Select time</option>
            {SLOTS.map((s) => (
              <option key={s.label} value={s.label} disabled={slotDisabled(s.mins)}>
                {s.label}
              </option>
            ))}
          </select>
          {errors.time && <small className="vf-e">{errors.time}</small>}
        </div>
      </div>

      <div>
        <label className="vf-l" htmlFor="vf-name">
          Full name
        </label>
        <input
          id="vf-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          className={errors.name ? 'bad' : ''}
        />
        {errors.name && <small className="vf-e">{errors.name}</small>}
      </div>

      <div>
        <label className="vf-l" htmlFor="vf-email">
          Email
        </label>
        <input
          id="vf-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          className={errors.email ? 'bad' : ''}
        />
        {errors.email && <small className="vf-e">{errors.email}</small>}
      </div>

      <div>
        <label className="vf-l" htmlFor="vf-phone">
          Mobile
        </label>
        <div className="vf-row">
          <CountryPicker value={iso} onChange={setIso} />
          <div className="vf-ph">
            <Phone size={16} />
            <input
              id="vf-phone"
              type="tel"
              inputMode="numeric"
              placeholder="Phone number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              autoComplete="tel-national"
              className={errors.phone ? 'bad' : ''}
            />
          </div>
        </div>
        {errors.phone && <small className="vf-e">{errors.phone}</small>}
      </div>

      {mode === 'In-person' && (
        <div>
          <span className="vf-l">Number of visitors</span>
          <div className="vf-step">
            <button type="button" onClick={() => setGuests((g) => Math.max(1, g - 1))} aria-label="Fewer visitors">
              −
            </button>
            <b>{guests}</b>
            <button type="button" onClick={() => setGuests((g) => Math.min(10, g + 1))} aria-label="More visitors">
              +
            </button>
          </div>
        </div>
      )}

      <div>
        <label className="vf-l" htmlFor="vf-msg">
          Notes <em>(optional)</em>
        </label>
        <textarea
          id="vf-msg"
          rows={3}
          maxLength={2000}
          value={message}
          placeholder={`Anything we should know before the visit to “${title}”?`}
          onChange={(e) => setMessage(e.target.value)}
        />
        {errors.message && <small className="vf-e">{errors.message}</small>}
      </div>

      {serverErr && (
        <p className="vf-e box-e" role="alert">
          {serverErr}
        </p>
      )}

      <button type="submit" className="vf-btn" disabled={busy}>
        {busy ? (
          <>
            <Loader2 size={18} className="vf-spin" /> Sending…
          </>
        ) : (
          <>Confirm visit request</>
        )}
      </button>
    </form>
  );
}

export default function PropertyDetail() {
  const { id = '' } = useParams();
  const { pathname, search } = useLocation();
  const { market } = useLocationContext();
  const { isAuthenticated } = useUserAuth();
  const { getListings, getSimilarListings } = useSiteContent();
  const navigate = useNavigate();
  const listings = getListings();

  // Find listing strictly belonging to the currently active market
  const exact = useMemo(() => listings.find((item) => item.id === id && item.market === market), [listings, id, market]);

  // If not found in active market, check if this ID belongs to the previous market to find an equivalent
  const prevL = useMemo(() => (!exact ? listings.find((item) => item.id === id) : undefined), [listings, exact, id]);

  const equivL = useMemo(() => {
    if (!prevL) return undefined;
    const targetListings = listings.filter((item) => item.market === market);
    if (!targetListings.length) return undefined;
    return (
      targetListings.find((item) => item.dev.toLowerCase() === prevL.dev.toLowerCase()) ||
      targetListings.find(
        (item) => item.category === prevL.category && item.type.toLowerCase() === prevL.type.toLowerCase()
      ) ||
      targetListings.find((item) => item.category === prevL.category) ||
      targetListings[0]
    );
  }, [listings, prevL, market]);

  const l = exact || equivL;

  // Sync route if viewing an equivalent listing in the new market
  useEffect(() => {
    if (!exact && prevL) {
      if (equivL) {
        navigate(`/properties/${equivL.id}`, { replace: true });
      } else {
        navigate('/properties', { replace: true });
      }
    }
  }, [exact, prevL, equivL, navigate]);

  if (!l)
    return (
      <InnerPageBanner
        title="Property not found"
        crumbs={[
          ['Home', '/'],
          ['Properties', '/properties'],
        ]}
      >
        <Link className="btn gold" to="/properties">
          Browse properties
        </Link>
      </InnerPageBanner>
    );

  const u = l.market === 'Pune' ? 'BHK' : 'Beds';
  const bedCountLabel =
    l.bhk || (l.beds > 0 ? `${l.beds} ${u}` : l.type || 'Commercial');
  const hasBeds = !!l.bhk || l.beds > 0;
  const sim = getSimilarListings(l.id, l.market);
  const waPhone =
    SITE.phones.find((p) => (l.market === 'Pune' ? p.label === 'India' : p.label === 'UAE'))?.display ?? '';

  const goBook = () => {
    if (!isAuthenticated) {
      const returnTo = `${pathname}${search}`;
      savePendingFormContext({
        formKey: `visit:${l.id}`,
        returnTo,
        sectionId: 'book-visit',
      });
      navigate(buildAuthRequiredUrl(returnTo));
      return;
    }
    document.getElementById('book-visit')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="prx">
      <style>{CSS}</style>

      <section className="ph sm">
        <div className="w">
          <Breadcrumbs
            items={[
              ['Home', '/'],
              ['Properties', '/properties'],
              [l.title],
            ]}
          />
        </div>
      </section>

      <section className="w sec pdh">
        <div>
          <div className="bdg">
            <span className="chip">For Sale</span>
            {l.tag && <span className="chip s">{l.tag}</span>}
            {l.dev && <span className="chip s">{l.dev}</span>}
            {l.category && <span className="chip s">{l.category}</span>}
          </div>
          <h1>{l.title}</h1>
          <p>
            <MapPin size={16} /> {l.loc}
            {l.dev ? ` · ${l.dev}` : ''}
          </p>
        </div>

        <div className="pdp">
          <b>{money(l)}</b>
          <small>Ref {l.id.toUpperCase()}</small>
        </div>
      </section>

      <section className="w">
        <PropertyGallery
          imgs={l.gallery}
          rawImgs={
            isBurjBinghatti(l)
              ? BURJ_BINGHATTI_IMAGES
              : isLodhaMassimo(l)
                ? LODHA_MASSIMO_IMAGES
                : isKohinoorKaleido(l)
                  ? KOHINOOR_KALEIDO_IMAGES
                  : isCasagrandRomanTown(l)
                    ? CASAGRAND_ROMAN_TOWN_IMAGES
                    : isKohinoorBusinessTower(l)
                      ? KOHINOOR_BUSINESS_TOWER_IMAGES
                      : isPlatinum9WorldTower(l)
                        ? PLATINUM_9_WORLD_TOWER_IMAGES
                        : isCeratecTower108(l)
                          ? CERATEC_TOWER_108_IMAGES
                          : undefined
          }
          alt={l.title}
          videos={l.videos}
        />
      </section>

      <section className="w sec det">
        <div>
          <div className="kf">
            <span>
              <i className="prx-ic">
                <BedDouble size={18} />
              </i>
              <em>{hasBeds ? (l.bhk ? 'Configuration' : 'Bedrooms') : 'Category'}</em>
              <b>{bedCountLabel}</b>
            </span>
            <span>
              <i className="prx-ic">
                <Bath size={18} />
              </i>
              <em>Bathrooms</em>
              <b>{l.baths} Baths</b>
            </span>
            <span>
              <i className="prx-ic">
                <Ruler size={18} />
              </i>
              <em>Area</em>
              <b>{l.areaText || `${l.area.toLocaleString('en-US')} sqft`}</b>
            </span>
            <span>
              <i className="prx-ic">
                <Building size={18} />
              </i>
              <em>Property type</em>
              <b>{l.type}</b>
            </span>
          </div>

          <h2>Description</h2>
          <p>{l.desc}</p>

          <h2>Amenities &amp; Features</h2>
          <div className="am">
            {l.amenities.map((a) => (
              <div key={a}>
                <span className="prx-ai">{amenityIcon(a)}</span>
                {a}
              </div>
            ))}
          </div>

          <h2>Plan your finances</h2>
          <div className="prx-calc">
            <MortgageCalculator
              amt={l.amt}
              cur={l.market === 'Pune' ? '₹' : 'AED'}
              rate={l.market === 'Pune' ? 8.5 : 4.5}
            />
          </div>
        </div>

        <aside>
          <div className="box" id="book-visit">
            <small>Starting Price</small>
            <h3>{money(l)}</h3>

            <div className="agent">
              <span>A</span>
              <div>
                <b>Aurelia Property Consultant</b>
                {SITE.phones
                  .filter((p) => (l.market === 'Pune' ? p.label === 'India' : p.label === 'UAE'))
                  .map((p) => (
                    <a key={p.href} href={p.href}>
                      {p.display}
                    </a>
                  ))}
              </div>
            </div>

            <h4>Book a site visit</h4>
            <p className="fine">
              Pick a date and time that suits you — we’ll confirm within one business day.
            </p>
            <VisitBookingForm
              key={l.id}
              listingId={l.id}
              title={l.title}
              loc={l.loc}
              market={l.market}
              whatsapp={waPhone}
            />
          </div>
        </aside>
      </section>

      <section className="w sec">
        <SectionHead title={`Similar properties in ${l.market}`} />
        <div className="grid g3">
          {sim.map((x) => (
            <ListingCard key={x.id} l={x} />
          ))}
        </div>
      </section>

      <div className="prx-mcta">
        <button onClick={goBook}>
          Book a visit <ArrowRight size={16} />
        </button>
        <a href={(l.market === 'Pune' ? SITE.phones[0] : SITE.phones[1]).href}>
          <Phone size={16} /> Call
        </a>
      </div>
    </div>
  );
}