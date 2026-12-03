import React, { useState } from 'react';
import { Check, MessageCircle } from 'lucide-react';
import type { Field } from '@/data/types';
import { submitEnquiry, EnquiryType } from '@/api/api';
import { useLocationContext } from '@/contexts/LocationContext';
import { buildWhatsAppUrl, openWhatsApp } from '@/lib/whatsapp';

interface Props {
  fields: Field[];
  btn: string;
  type?: EnquiryType;
  note?: string;
  init?: string;
  propertyOrProject?: string;
}

/** Generic form: builds inputs from a field list and posts them through api/enquiries and WhatsApp. */
export function EnquiryForm({
  fields,
  btn,
  type = 'contact',
  note = 'We’ll respond within one business day.',
  init = '',
  propertyOrProject,
}: Props) {
  const { market, country } = useLocationContext();
  const [state, setState] = useState<'idle' | 'sending' | 'done' | 'error'>('idle');
  const [waUrl, setWaUrl] = useState<string>('');

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setState('sending');

    const data = Object.fromEntries(
      new FormData(e.currentTarget).entries(),
    ) as Record<string, string>;

    // Generate formatted WhatsApp message and click-to-chat URL
    const url = buildWhatsAppUrl({
      type,
      market,
      propertyOrProject,
      data,
    });
    setWaUrl(url);

    try {
      // Fire backend enquiry (email notification) in background
      submitEnquiry(type, data, { market, country, propertyOrProject }).catch(
        () => {},
      );

      // Open WhatsApp pre-filled conversation directly
      openWhatsApp(url);
      setState('done');
    } catch (err) {
      // Fallback: still open WhatsApp even if backend network call failed
      openWhatsApp(url);
      setState('done');
    }
  };

  if (state === 'done')
    return (
      <div className="ok">
        <Check size={22} />
        <div>
          <p>
            <b>Thank you!</b> {note}
          </p>
          {waUrl && (
            <p style={{ marginTop: '0.75rem' }}>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="btn gold"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.5rem',
                  fontSize: '0.9rem',
                  padding: '0.5rem 1rem',
                  borderRadius: '6px',
                  textDecoration: 'none',
                  marginTop: '0.25rem',
                }}
              >
                <MessageCircle size={16} /> Continue to WhatsApp
              </a>
            </p>
          )}
        </div>
      </div>
    );

  return (
    <form className="form" onSubmit={onSubmit}>
      {fields.map(([label, t, opts, half]) => {
        const c = half ? 'half' : '';
        const req = !/optional/i.test(label);

        return (
          <label key={label} className={c}>
            <span>{label}</span>
            {t === 'area' ? (
              <textarea name={label} required={req} rows={4} defaultValue={init} />
            ) : t === 'select' ? (
              <select name={label} required defaultValue="">
                <option value="" disabled>
                  Select
                </option>
                {opts!.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            ) : (
              <input name={label} required={req} type={t} />
            )}
          </label>
        );
      })}

      {state === 'error' && (
        <p className="err" role="alert">
          Something went wrong. Please try again or call us.
        </p>
      )}

      <button className="btn" disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : btn}
      </button>
    </form>
  );
}