import React from 'react';
import { A, D } from '@/lib/assets';
import type { Developer } from '@/data/types';

export const DeveloperLogo = ({ d }: { d: Developer }) =>
  d.l ? (
    <img src={D(d.l) || A(d.l)} alt={d.n} title={d.n} />
  ) : (
    <span className={'wm' + (d.w ? ' ' + d.w : '')}>{d.n}</span>
  );
