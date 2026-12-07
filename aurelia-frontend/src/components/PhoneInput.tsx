import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, ChevronUp, Phone, Search } from 'lucide-react';
import * as Flags from 'country-flag-icons/react/3x2';
import {
  COUNTRIES,
  CountryOption,
  defaultCountryForMarket,
  detectCountryFromInput,
  filterCountries,
  findCountryByDialCode,
  findCountryByIso,
  formatInternationalPhone,
} from '@/data/countries';
import '@/styles/phoneInput.css';

type FlagRegistry = Record<string, React.ComponentType<React.SVGProps<SVGSVGElement>>>;
const FLAG_MAP = Flags as unknown as FlagRegistry;

function CountryFlag({ iso }: { iso: string }) {
  const FlagComponent = FLAG_MAP[iso];
  if (!FlagComponent) {
    return <span className="ap-flag-fallback" aria-hidden="true">{iso}</span>;
  }
  return (
    <span className="ap-flag" aria-hidden="true">
      <FlagComponent />
    </span>
  );
}

export interface PhoneInputProps {
  /** Form field name submitted in FormData (receives full "+CC number"). */
  name?: string;
  /** Optional input id for external <label htmlFor>. */
  id?: string;
  /** Active website market ('Pune' -> India +91, 'Dubai' -> UAE +971). */
  market?: string;
  /** Controlled national number (optional). */
  value?: string;
  /** Controlled country dial code or ISO (optional). */
  countryCode?: string;
  /** Called whenever national number or selected country changes. */
  onValueChange?: (details: {
    national: string;
    dialCode: string;
    iso: string;
    full: string;
  }) => void;
  required?: boolean;
  invalid?: boolean;
  disabled?: boolean;
  placeholder?: string;
  autoComplete?: string;
}

export function PhoneInput({
  name,
  id,
  market,
  value,
  countryCode,
  onValueChange,
  required = true,
  invalid = false,
  disabled = false,
  placeholder = 'Phone number',
  autoComplete = 'tel-national',
}: PhoneInputProps) {
  const isControlled = value !== undefined;

  const [internalCountry, setInternalCountry] = useState<CountryOption>(() =>
    findCountryByDialCode(countryCode) || defaultCountryForMarket(market),
  );
  const [internalNumber, setInternalNumber] = useState('');
  const [userPickedCountry, setUserPickedCountry] = useState(false);

  const selectedCountry: CountryOption = useMemo(() => {
    if (countryCode) {
      return (
        findCountryByIso(countryCode) ||
        findCountryByDialCode(countryCode) ||
        internalCountry
      );
    }
    return internalCountry;
  }, [countryCode, internalCountry]);

  const nationalNumber = isControlled ? value : internalNumber;

  // Sync default country with active website market tab unless user picked one manually
  useEffect(() => {
    if (!countryCode && !userPickedCountry) {
      setInternalCountry(defaultCountryForMarket(market));
    }
  }, [market, countryCode, userPickedCountry]);

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [pos, setPos] = useState<{ top: number; left: number; width: number }>({
    top: 0,
    left: 0,
    width: 340,
  });

  const wrapRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const phoneRef = useRef<HTMLInputElement>(null);

  const filteredCountries = useMemo(() => filterCountries(query), [query]);

  const fullPhone = useMemo(
    () => formatInternationalPhone(selectedCountry.dialCode, nationalNumber),
    [selectedCountry.dialCode, nationalNumber],
  );

  const updatePosition = () => {
    const el = wrapRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(Math.max(rect.width, 300), Math.min(360, vw - 24));
    const left = Math.max(12, Math.min(rect.left, vw - width - 12));
    const estimatedHeight = 330;
    const spaceBelow = vh - rect.bottom;
    const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;
    const top = openUpward
      ? Math.max(12, rect.top - estimatedHeight - 6)
      : Math.min(vh - 60, rect.bottom + 6);
    setPos({ top, left, width });
  };

  useEffect(() => {
    if (!open) return undefined;
    updatePosition();

    const focusTimer = requestAnimationFrame(() => {
      searchRef.current?.focus();
    });

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node;
      if (
        wrapRef.current?.contains(target) ||
        dropdownRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
      setQuery('');
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setQuery('');
      }
    };

    const handleReposition = () => updatePosition();

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    window.addEventListener('resize', handleReposition);
    window.addEventListener('scroll', handleReposition, true);

    return () => {
      cancelAnimationFrame(focusTimer);
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
      window.removeEventListener('resize', handleReposition);
      window.removeEventListener('scroll', handleReposition, true);
    };
  }, [open]);

  const emitChange = (nextCountry: CountryOption, nextNational: string) => {
    onValueChange?.({
      national: nextNational,
      dialCode: nextCountry.dialCode,
      iso: nextCountry.iso,
      full: formatInternationalPhone(nextCountry.dialCode, nextNational),
    });
  };

  const handleSelectCountry = (c: CountryOption) => {
    setUserPickedCountry(true);
    setInternalCountry(c);
    setOpen(false);
    setQuery('');
    emitChange(c, nationalNumber);
    requestAnimationFrame(() => phoneRef.current?.focus());
  };

  const handleNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // If user pastes or types a full "+CC..." number, sync the selector automatically.
    const detected = detectCountryFromInput(raw);
    if (detected) {
      setUserPickedCountry(true);
      setInternalCountry(detected.country);
      if (!isControlled) setInternalNumber(detected.national);
      emitChange(detected.country, detected.national);
      return;
    }

    if (!isControlled) setInternalNumber(raw);
    emitChange(selectedCountry, raw);
  };

  return (
    <div className="ap-wrap" ref={wrapRef}>
      {name && <input type="hidden" name={name} value={fullPhone} />}

      <div className="ap-row">
        <button
          type="button"
          className={`ap-trigger${invalid ? ' is-error' : ''}`}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={`Country code ${selectedCountry.name} ${selectedCountry.dialCode}`}
          disabled={disabled}
          onClick={() => {
            if (!open) updatePosition();
            setOpen((prev) => !prev);
          }}
        >
          <CountryFlag iso={selectedCountry.iso} />
          <span className="ap-code">{selectedCountry.dialCode}</span>
          {open ? (
            <ChevronUp size={15} className="ap-chev" aria-hidden="true" />
          ) : (
            <ChevronDown size={15} className="ap-chev" aria-hidden="true" />
          )}
        </button>

        <div className={`ap-input-box${invalid ? ' is-error' : ''}`}>
          <Phone size={16} className="ap-phone-icon" aria-hidden="true" />
          <input
            ref={phoneRef}
            id={id}
            type="tel"
            inputMode="tel"
            className="ap-input"
            placeholder={placeholder}
            required={required}
            disabled={disabled}
            maxLength={20}
            autoComplete={autoComplete}
            aria-invalid={invalid ? 'true' : undefined}
            value={nationalNumber}
            onChange={handleNumberChange}
          />
        </div>
      </div>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={dropdownRef}
            className="ap-dropdown"
            style={{ top: pos.top, left: pos.left, width: pos.width }}
          >
            <div className="ap-search-wrap">
              <div className="ap-search-box">
                <Search size={16} className="ap-search-icon" aria-hidden="true" />
                <input
                  ref={searchRef}
                  type="text"
                  className="ap-search-input"
                  placeholder="Search country or code"
                  aria-label="Search country or code"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </div>
            </div>

            <div className="ap-list" role="listbox" aria-label="Countries">
              {filteredCountries.length === 0 ? (
                <div className="ap-empty">No matching countries</div>
              ) : (
                filteredCountries.map((c: CountryOption) => {
                  const isSelected = c.iso === selectedCountry.iso;
                  return (
                    <button
                      key={c.iso}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`ap-option${isSelected ? ' is-selected' : ''}`}
                      onClick={() => handleSelectCountry(c)}
                    >
                      <CountryFlag iso={c.iso} />
                      <span className="ap-option-name">{c.name}</span>
                      <span className="ap-option-code">{c.dialCode}</span>
                      {isSelected && (
                        <Check
                          size={16}
                          className="ap-option-check"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
