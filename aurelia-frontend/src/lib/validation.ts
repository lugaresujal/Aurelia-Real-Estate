import type { Field } from '@/data/types';
import { COUNTRIES, findCountryByDialCode, findCountryByIso } from '@/data/countries';

/**
 * Client-side form validation shared by every website form.
 * Mirrors the backend rules (src/lib/validateEnquiry.js) so the same
 * values are accepted on both sides — no legitimate user is blocked.
 */

const EMAIL_RE =
  /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;

const NAME_RE = /^[\p{L}][\p{L}\p{M}\s'’.&-]*$/u;

const DUMMY_NAMES = new Set([
  'test',
  'testing',
  'abc',
  'abcd',
  'abcdef',
  'asdf',
  'qwerty',
  'dummy',
  'name',
  'user',
  'username',
  'sample',
  'foo',
  'bar',
  'baz',
  'xxx',
  'xxxx',
  'aaa',
  'bbb',
  'zzz',
  'xyz',
  '123',
  '1234',
  'abc123',
  'john doe',
  'jane doe',
  'john doe1',
  'test user',
  'dummy user',
  'sample user',
  'fake user',
  'fake name',
  'dummy name',
  'asdf asdf',
  'noone',
  'someone',
  'person',
  'null',
  'undefined',
  'none',
  'n/a',
]);

const DUMMY_EMAIL_LOCALS = new Set([
  'test',
  'testing',
  'abc',
  'asdf',
  'qwerty',
  'xxx',
  'dummy',
  'foo',
  'bar',
  'hello',
  'hi',
  'email',
  'admin',
  'null',
  'undefined',
  'sample',
  'noone',
  'someone',
  'fake',
  'aaaa',
  '1234',
  '12345',
  'noreply',
]);

export const MAX_NAME_LENGTH = 80;
export const MAX_EMAIL_LENGTH = 254;
export const MAX_PHONE_LENGTH = 20;
export const MAX_MESSAGE_LENGTH = 2000;
export const MIN_MESSAGE_LENGTH = 5;

const text = (v: unknown) => (v === undefined || v === null ? '' : String(v).trim());
const collapse = (v: string) => v.replace(/\s+/g, ' ');

/** Returns an error message, or '' when the name is acceptable. */
export function validateName(
  value: unknown,
  { required = true, label = 'name' } = {},
): string {
  const v = collapse(text(value));
  if (!v) return required ? `Please enter your ${label}.` : '';
  if (v.length < 2) return `Your ${label} must be at least 2 characters.`;
  if (v.length > MAX_NAME_LENGTH)
    return `Your ${label} must be ${MAX_NAME_LENGTH} characters or fewer.`;
  if (!/\p{L}/u.test(v)) return `Please enter a valid ${label}.`;
  if (!NAME_RE.test(v)) return `Please enter a valid ${label}.`;
  if (DUMMY_NAMES.has(v.toLowerCase())) return `Please enter your real ${label}.`;
  if (/^(.)\1+$/.test(v.replace(/\s/g, ''))) return `Please enter a valid ${label}.`;
  return '';
}

/** Returns an error message, or '' when the email is acceptable. */
export function validateEmail(value: unknown, { required = true } = {}): string {
  const v = text(value);
  if (!v) return required ? 'Please enter your email address.' : '';
  if (v.length > MAX_EMAIL_LENGTH) return 'Please enter a valid email address.';
  if (/\s/.test(v) || v.includes('..')) return 'Please enter a valid email address.';
  if (!EMAIL_RE.test(v)) return 'Please enter a valid email address.';
  const local = v.slice(0, v.lastIndexOf('@')).toLowerCase();
  if (DUMMY_EMAIL_LOCALS.has(local)) return 'Please enter a real email address.';
  return '';
}

function isAscendingSequential(digits: string): boolean {
  if (digits.length < 7) return false;
  for (let i = 1; i < digits.length; i += 1) {
    const prev = digits.charCodeAt(i - 1) - 48;
    const cur = digits.charCodeAt(i) - 48;
    if ((cur - prev + 10) % 10 !== 1) return false;
  }
  return true;
}

function isSequentialDigits(digits: string): boolean {
  if (digits.length < 7) return false;
  let ascending = true;
  let descending = true;
  for (let i = 1; i < digits.length; i += 1) {
    const prev = digits.charCodeAt(i - 1) - 48;
    const cur = digits.charCodeAt(i) - 48;
    if ((cur - prev + 10) % 10 !== 1) ascending = false;
    if ((prev - cur + 10) % 10 !== 1) descending = false;
    if (!ascending && !descending) return false;
  }
  return ascending || descending;
}

const COUNTRIES_BY_CODE_LEN = [...COUNTRIES].sort(
  (a, b) => b.dialCode.length - a.dialCode.length,
);

/** Returns an error message, or '' when the mobile number is acceptable. */
export function validatePhone(
  value: unknown,
  {
    required = true,
    countryCode,
    countryIso,
  }: { required?: boolean; countryCode?: string; countryIso?: string } = {},
): string {
  const raw = text(value);
  if (!raw) return required ? 'Please enter your mobile number.' : '';
  if (!/^\+?[\d\s().-]+$/.test(raw)) {
    return 'Enter a valid mobile number using digits only.';
  }

  let v = raw;
  if (countryCode && !raw.startsWith('+')) {
    const cc = text(countryCode);
    if (!/^\+[1-9]\d{0,3}$/.test(cc)) {
      return 'Enter a valid country code before your mobile number.';
    }
    v = `${cc} ${raw}`;
  }

  const compact = v.replace(/[\s().-]/g, '');
  if (v.startsWith('+') && !/^\+[1-9]\d{5,14}$/.test(compact)) {
    return 'Enter a valid country code and mobile number.';
  }

  const digits = v.replace(/\D/g, '');
  let subscriber = digits;

  if (v.startsWith('+')) {
    const explicit =
      (countryIso ? findCountryByIso(countryIso) : undefined) ||
      (countryCode ? findCountryByDialCode(countryCode) : undefined);
    const matched =
      explicit && compact.startsWith(explicit.dialCode)
        ? explicit
        : COUNTRIES_BY_CODE_LEN.find((c) => compact.startsWith(c.dialCode));

    if (matched) {
      subscriber = compact.slice(matched.dialCode.length);
      if (subscriber.length < matched.minDigits || subscriber.length > matched.maxDigits) {
        const range =
          matched.minDigits === matched.maxDigits
            ? `${matched.minDigits} digits`
            : `${matched.minDigits} to ${matched.maxDigits} digits`;
        return `Enter a valid ${matched.name} phone number (${range} after ${matched.dialCode}).`;
      }
    }
  } else if (digits.length === 11 && digits.startsWith('0')) {
    subscriber = digits.slice(1);
  }

  if (digits.length < 7 || digits.length > 15) {
    return 'Enter a valid mobile number (7 to 15 digits).';
  }

  if (
    /^(\d)\1+$/.test(digits) ||
    /^(\d)\1+$/.test(subscriber) ||
    /(\d)\1{6,}/.test(digits)
  ) {
    return 'Please enter a real mobile number.';
  }
  if (isSequentialDigits(digits) || isAscendingSequential(subscriber)) {
    return 'Please enter a real mobile number.';
  }
  return '';
}

/** Returns an error message, or '' when the message is acceptable. */
export function validateMessage(value: unknown, { required = true } = {}): string {
  const v = text(value);
  if (!v) return required ? 'Please enter your message.' : '';
  if (required && v.length < MIN_MESSAGE_LENGTH) {
    return `Your message must be at least ${MIN_MESSAGE_LENGTH} characters.`;
  }
  if (v.length > MAX_MESSAGE_LENGTH) {
    return `Your message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`;
  }
  return '';
}

const NAME_LABELS = [
  'Full name',
  'Name',
  'First name',
  'Last name',
  'firstName',
  'lastName',
  'fullName',
  'name',
];

function isOptional(label: string): boolean {
  return /optional/i.test(label);
}

function isNameLabel(label: string): boolean {
  return NAME_LABELS.some(
    (l) => l.toLowerCase() === label.toLowerCase() || label.toLowerCase().includes('name'),
  );
}

/**
 * Validates every field of a form (from the shared field definition list).
 * Returns a map of label → error message (empty object when valid).
 */
export function validateFields(
  fields: Field[],
  data: Record<string, string>,
  options?: { phoneCountryIso?: string; phoneCountryCode?: string },
): Record<string, string> {
  const errors: Record<string, string> = {};

  for (const [label, type] of fields) {
    const value = data[label] ?? '';
    const required = !isOptional(label);
    let error = '';

    if (type === 'email') {
      error = validateEmail(value, { required });
    } else if (type === 'tel') {
      error = validatePhone(value, {
        required,
        countryIso: options?.phoneCountryIso,
        countryCode: options?.phoneCountryCode,
      });
    } else if (type === 'area') {
      error = validateMessage(value, { required });
    } else if (type === 'select') {
      if (required && !text(value)) error = `Please select “${label}”.`;
      else if (text(value).length > 300) error = `“${label}” is too long.`;
    } else if (isNameLabel(label)) {
      const shortLabel = /first/i.test(label)
        ? 'first name'
        : /last/i.test(label)
          ? 'last name'
          : 'name';
      error = validateName(value, { required, label: shortLabel });
    } else {
      // Generic text input (role, property location, …)
      const v = text(value);
      if (required && !v) error = `Please fill in “${label}”.`;
      else if (v.length > 300) error = `“${label}” must be 300 characters or fewer.`;
    }

    if (error) errors[label] = error;
  }

  return errors;
}
