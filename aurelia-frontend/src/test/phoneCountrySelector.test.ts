import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import { LocationProvider } from '@/contexts/LocationContext';
import { EnquiryForm } from '@/components/EnquiryForm';
import Auth from '@/pages/Auth';
import {
  NAME_FIELDS,
  MESSAGE_FIELD,
  ENQUIRY_FIELDS,
  LIST_PROPERTY_FIELDS,
  CAREER_FIELDS,
} from '@/data/forms';
import {
  COUNTRIES,
  defaultCountryForMarket,
  detectCountryFromInput,
  filterCountries,
  formatInternationalPhone,
} from '@/data/countries';
import { validatePhone } from '@/lib/validation';

describe('International Country Selector data & search', () => {
  it('includes India, UAE, and broad international coverage', () => {
    expect(COUNTRIES.length).toBeGreaterThan(150);
    expect(COUNTRIES.some((c) => c.iso === 'IN' && c.dialCode === '+91')).toBe(true);
    expect(COUNTRIES.some((c) => c.iso === 'AE' && c.dialCode === '+971')).toBe(true);
    expect(COUNTRIES.some((c) => c.iso === 'GB' && c.dialCode === '+44')).toBe(true);
    expect(COUNTRIES.some((c) => c.iso === 'US' && c.dialCode === '+1')).toBe(true);
  });

  it('defaults to India (+91) for Pune and UAE (+971) for Dubai', () => {
    expect(defaultCountryForMarket('Pune').dialCode).toBe('+91');
    expect(defaultCountryForMarket('Dubai').dialCode).toBe('+971');
  });

  it('searches by country name, alias, ISO code, and dialing code', () => {
    expect(filterCountries('India').some((c) => c.iso === 'IN')).toBe(true);
    expect(filterCountries('+971').some((c) => c.iso === 'AE')).toBe(true);
    expect(filterCountries('971').some((c) => c.iso === 'AE')).toBe(true);
    expect(filterCountries('UAE').some((c) => c.iso === 'AE')).toBe(true);
    expect(filterCountries('Saudi').some((c) => c.iso === 'SA')).toBe(true);
    expect(filterCountries('UK').some((c) => c.iso === 'GB')).toBe(true);
    expect(filterCountries('nonexistent-xyz')).toHaveLength(0);
  });

  it('formats international numbers without duplicating country codes', () => {
    expect(formatInternationalPhone('+971', '50 123 4567')).toBe('+971 50 123 4567');
    expect(formatInternationalPhone('+91', '+91 98765 43210')).toBe('+91 98765 43210');
    expect(formatInternationalPhone('+91', '')).toBe('');
  });

  it('detects country when pasting a full +CC number', () => {
    const detected = detectCountryFromInput('+971501234567');
    expect(detected?.country.iso).toBe('AE');
    expect(detected?.national).toBe('501234567');
  });
});

describe('Country-specific phone number validation', () => {
  it('validates numbers according to selected country rules', () => {
    expect(validatePhone('98765 43210', { countryCode: '+91', countryIso: 'IN' })).toBe('');
    expect(validatePhone('50 123 4567', { countryCode: '+971', countryIso: 'AE' })).toBe('');
    expect(validatePhone('50 123 4567', { countryCode: '+966', countryIso: 'SA' })).toBe('');
    expect(validatePhone('7700 900077', { countryCode: '+44', countryIso: 'GB' })).toBe('');
    expect(validatePhone('9123 4567', { countryCode: '+65', countryIso: 'SG' })).toBe('');

    // Incomplete or wrong-length numbers for selected country
    expect(validatePhone('123456', { countryCode: '+91', countryIso: 'IN' })).not.toBe('');
    expect(validatePhone('501234', { countryCode: '+971', countryIso: 'AE' })).not.toBe('');
    expect(validatePhone('5012345', { countryCode: '+966', countryIso: 'SA' })).not.toBe('');
    expect(validatePhone('9999999999', { countryCode: '+91', countryIso: 'IN' })).not.toBe('');
  });
});

describe('Every website form renders the international PhoneInput selector', () => {
  const renderForm = (market: 'Pune' | 'Dubai', node: React.ReactElement) =>
    renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: [`/?market=${market}`] },
        React.createElement(LocationProvider, null, node),
      ),
    );

  it('renders PhoneInput on Contact, Property, Project, List Property, Management, and Career forms', () => {
    const variants: [string, Parameters<typeof EnquiryForm>[0]][] = [
      ['contact', { type: 'contact', btn: 'Send message', fields: [...NAME_FIELDS, MESSAGE_FIELD] }],
      ['property', { type: 'property', btn: 'Send enquiry', fields: ENQUIRY_FIELDS }],
      ['project', { type: 'project', btn: 'Send enquiry', fields: ENQUIRY_FIELDS }],
      ['list-property', { type: 'list-property', btn: 'Submit property', fields: LIST_PROPERTY_FIELDS }],
      ['management', { type: 'management', btn: 'Send message', fields: [...NAME_FIELDS, MESSAGE_FIELD] }],
      ['career', { type: 'career', btn: 'Submit application', fields: CAREER_FIELDS }],
    ];

    for (const [, props] of variants) {
      const puneHtml = renderForm('Pune', React.createElement(EnquiryForm, props));
      expect(puneHtml).toContain('ap-trigger');
      expect(puneHtml).toContain('+91');
      expect(puneHtml).toContain('placeholder="Phone number"');

      const dubaiHtml = renderForm('Dubai', React.createElement(EnquiryForm, props));
      expect(dubaiHtml).toContain('ap-trigger');
      expect(dubaiHtml).toContain('+971');
      expect(dubaiHtml).toContain('placeholder="Phone number"');
    }
  });

  it('renders PhoneInput instead of plain select on Auth registration form', () => {
    const html = renderToStaticMarkup(
      React.createElement(
        MemoryRouter,
        { initialEntries: ['/register?market=Dubai'] },
        React.createElement(LocationProvider, null, React.createElement(Auth)),
      ),
    );
    expect(html).toContain('ap-trigger');
    expect(html).toContain('+971');
    expect(html).not.toContain('auth-phone-cc');
  });
});
