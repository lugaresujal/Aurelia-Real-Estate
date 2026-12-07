import React, { useEffect, useRef, useState } from 'react';
import { Check, MessageCircle } from 'lucide-react';
import type { Field } from '@/data/types';
import { submitEnquiry, EnquiryType } from '@/api/api';
import { useLocationContext } from '@/contexts/LocationContext';
import { buildWhatsAppUrl, openWhatsApp } from '@/lib/whatsapp';
import { validateFields, MAX_NAME_LENGTH, MAX_EMAIL_LENGTH, MAX_PHONE_LENGTH, MAX_MESSAGE_LENGTH } from '@/lib/validation';
import { PhoneInput } from '@/components/PhoneInput';
import { defaultCountryForMarket } from '@/data/countries';

interface Props {
  fields: Field[];
  btn: string;
  type?: EnquiryType;
  note?: string;
  init?: string;
  propertyOrProject?: string;
}

/** Generic form: validates input, posts through api/enquiries (email) and opens WhatsApp. */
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
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [errorMsg, setErrorMsg] = useState('');
  const [waUrl, setWaUrl] = useState<string>('');
  const defaultCountry = defaultCountryForMarket(market);
  const phoneCountryRef = useRef<{ dialCode: string; iso: string }>({
    dialCode: defaultCountry.dialCode,
    iso: defaultCountry.iso,
  });

  useEffect(() => {
    const def = defaultCountryForMarket(market);
    phoneCountryRef.current = { dialCode: def.dialCode, iso: def.iso };
    setState('idle');
    setErrors({});
    setErrorMsg('');
    setWaUrl('');
  }, [market, propertyOrProject]);

  const clearFieldError = (label: string) => {
    if (errors[label]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[label];
        return next;
      });
    }
    if (state === 'error') {
      setState('idle');
      setErrorMsg('');
    }
  };

  const maxLengthFor = (t: string, label: string) =>
    t === 'area'
      ? MAX_MESSAGE_LENGTH
      : t === 'email'
        ? MAX_EMAIL_LENGTH
        : t === 'tel'
          ? MAX_PHONE_LENGTH
          : /name/i.test(label)
            ? MAX_NAME_LENGTH
            : 300;

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    // Prevent duplicate submissions while a request is already in flight.
    if (state === 'sending') return;

    const form = e.currentTarget;
    const data = Object.fromEntries(new FormData(form).entries()) as Record<
      string,
      string
    >;

    // Client-side validation (mirrors the backend rules).
    const fieldErrors = validateFields(fields, data, {
      phoneCountryIso: phoneCountryRef.current.iso,
      phoneCountryCode: phoneCountryRef.current.dialCode,
    });
    setErrors(fieldErrors);
    if (Object.keys(fieldErrors).length > 0) {
      setState('idle');
      setErrorMsg('');
      requestAnimationFrame(() => {
        const firstInvalid = form.querySelector(
          '[aria-invalid="true"]',
        ) as HTMLElement | null;
        firstInvalid?.focus();
      });
      return;
    }

    // Trim surrounding whitespace before sending.
    const trimmed: Record<string, string> = {};
    for (const [k, v] of Object.entries(data)) trimmed[k] = String(v).trim();

    // Generate formatted WhatsApp message and click-to-chat URL
    const url = buildWhatsAppUrl({
      type,
      market,
      propertyOrProject,
      data: trimmed,
    });
    setWaUrl(url);
    setState('sending');
    setErrorMsg('');

    try {
      // Send the enquiry to the backend — success is only shown once the
      // email has been accepted for sending.
      await submitEnquiry(type, trimmed, { market, country, propertyOrProject });

      // Open WhatsApp pre-filled conversation directly (existing behaviour)
      openWhatsApp(url);
      setState('done');
    } catch (err) {
      // Email delivery failed: show a proper error (WhatsApp stays available).
      setErrorMsg(
        err instanceof Error && err.message
          ? err.message
          : 'We could not send your enquiry right now. Please try again in a moment.',
      );
      setState('error');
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
    <form className="form" onSubmit={onSubmit} noValidate>
      {fields.map(([label, t, opts, half]) => {
        const c = half ? 'half' : '';
        const req = !/optional/i.test(label);
        const error = errors[label];

        if (t === 'tel') {
          const phoneId = `enq-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
          return (
            <div key={label} className={`ap-field ${c}`}>
              <label htmlFor={phoneId} className="ap-field-label">
                {label}
              </label>
              <PhoneInput
                key={`${market}-${propertyOrProject || ''}`}
                id={phoneId}
                name={label}
                market={market}
                required={req}
                invalid={Boolean(error)}
                disabled={state === 'sending'}
                onValueChange={({ dialCode, iso }) => {
                  phoneCountryRef.current = { dialCode, iso };
                  clearFieldError(label);
                }}
              />
              {error && (
                <div className="err" role="alert">
                  {error}
                </div>
              )}
            </div>
          );
        }

        return (
          <label key={label} className={c}>
            <span>{label}</span>
            {t === 'area' ? (
              <textarea
                name={label}
                required={req}
                rows={4}
                defaultValue={init}
                maxLength={MAX_MESSAGE_LENGTH}
                aria-invalid={error ? 'true' : undefined}
                onChange={() => clearFieldError(label)}
              />
            ) : t === 'select' ? (
              <select
                name={label}
                required
                defaultValue=""
                aria-invalid={error ? 'true' : undefined}
                onChange={() => clearFieldError(label)}
              >
                <option value="" disabled>
                  Select
                </option>
                {opts!.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            ) : (
              <input
                name={label}
                required={req}
                type={t}
                maxLength={maxLengthFor(t, label)}
                aria-invalid={error ? 'true' : undefined}
                onChange={() => clearFieldError(label)}
              />
            )}
            {error && (
              <div className="err" role="alert">
                {error}
              </div>
            )}
          </label>
        );
      })}

      {state === 'error' && (
        <div className="err" role="alert">
          <p style={{ margin: 0 }}>
            {errorMsg ||
              'Something went wrong. Please try again or call us.'}
          </p>
          {waUrl && (
            <p style={{ margin: '0.5rem 0 0' }}>
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'inherit', textDecoration: 'underline' }}
              >
                Continue on WhatsApp instead →
              </a>
            </p>
          )}
        </div>
      )}

      <button className="btn" disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : btn}
      </button>
    </form>
  );
}
