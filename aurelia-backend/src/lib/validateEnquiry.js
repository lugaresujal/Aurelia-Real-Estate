/**
 * Server-side validation for every website form submission.
 *
 * Mirrors the frontend validation so invalid or dummy data cannot bypass
 * the checks by calling the API directly. Rules are intentionally
 * reasonable — real users are never blocked for normal input.
 */

const EMAIL_RE = /^[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[A-Za-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?\.)+[A-Za-z]{2,}$/;

const NAME_RE = /^[\p{L}][\p{L}\p{M}\s'’.&-]*$/u;

const DUMMY_NAMES = new Set([
  "test",
  "testing",
  "abc",
  "abcd",
  "abcdef",
  "asdf",
  "qwerty",
  "dummy",
  "name",
  "user",
  "username",
  "sample",
  "foo",
  "bar",
  "baz",
  "xxx",
  "xxxx",
  "aaa",
  "bbb",
  "zzz",
  "xyz",
  "123",
  "1234",
  "abc123",
  "john doe",
  "jane doe",
  "john doe1",
  "test user",
  "dummy user",
  "sample user",
  "fake user",
  "fake name",
  "dummy name",
  "asdf asdf",
  "noone",
  "someone",
  "person",
  "null",
  "undefined",
  "none",
  "n/a",
]);

const DUMMY_EMAIL_LOCALS = new Set([
  "test",
  "testing",
  "abc",
  "asdf",
  "qwerty",
  "xxx",
  "dummy",
  "foo",
  "bar",
  "hello",
  "hi",
  "email",
  "admin",
  "null",
  "undefined",
  "sample",
  "noone",
  "someone",
  "fake",
  "aaaa",
  "1234",
  "12345",
  "noreply",
]);

const MESSAGE_KEYS = ["Message", "message", "Tell us about yourself"];
const OPTIONAL_MESSAGE_KEYS = ["Additional details (optional)"];
const NAME_KEYS = ["Full name", "fullName", "Name", "name", "First name", "firstName", "Last name", "lastName"];
const EMAIL_KEYS = ["Email", "email"];
const PHONE_KEYS = ["Mobile", "Phone", "mobile", "phone", "Phone Number"];

/** Forms that collect the name as separate First name / Last name inputs. */
const FIRST_LAST_TYPES = new Set(["contact", "list-property", "management", "career"]);

const MAX_MESSAGE_LENGTH = 2000;
const MIN_MESSAGE_LENGTH = 5;

const text = (v) => (v === undefined || v === null ? "" : String(v).trim());
const collapse = (v) => v.replace(/\s+/g, " ");

/** Requirements per enquiry type — matches the fields each website form renders. */
const REQUIREMENTS = {
  contact: { name: true, email: true, mobile: true, message: true },
  "get-in-touch": { name: true, email: true, mobile: true, message: true },
  property: { name: true, email: true, mobile: true, message: true },
  project: { name: true, email: true, mobile: true, message: true },
  "schedule-visit": { name: true, email: true, mobile: true, message: false },
  management: { name: true, email: true, mobile: true, message: true },
  career: {
    name: true,
    email: true,
    mobile: true,
    message: true,
    messageKeys: ["Tell us about yourself"],
    requiredText: ["Role you’re applying for"],
  },
  "list-property": {
    name: true,
    email: true,
    mobile: true,
    message: false,
    requiredText: ["I want to", "I am a", "Property location", "Property type"],
  },
  newsletter: { name: false, email: true, mobile: false, message: false },
};

function isAscendingSequential(digits) {
  if (digits.length < 7) return false;
  for (let i = 1; i < digits.length; i += 1) {
    const prev = digits.charCodeAt(i - 1) - 48;
    const cur = digits.charCodeAt(i) - 48;
    if ((cur - prev + 10) % 10 !== 1) return false;
  }
  return true;
}

function isSequentialDigits(digits) {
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

/** Returns an error message, or "" when the value is acceptable. */
function validateName(value, { required = true, label = "name" } = {}) {
  const v = collapse(text(value));
  if (!v) return required ? `Please enter your ${label}.` : "";
  if (v.length < 2) return `Your ${label} must be at least 2 characters.`;
  if (v.length > 80) return `Your ${label} must be 80 characters or fewer.`;
  if (!/\p{L}/u.test(v)) return `Please enter a valid ${label}.`;
  if (!NAME_RE.test(v)) return `Please enter a valid ${label}.`;
  if (DUMMY_NAMES.has(v.toLowerCase())) return `Please enter your real ${label}.`;
  if (/^(.)\1+$/.test(v.replace(/\s/g, ""))) return `Please enter a valid ${label}.`;
  return "";
}

/** Returns an error message, or "" when the value is acceptable. */
function validateEmail(value, { required = true } = {}) {
  const v = text(value);
  if (!v) return required ? "Please enter your email address." : "";
  if (v.length > 254) return "Please enter a valid email address.";
  if (/\s/.test(v) || v.includes("..")) return "Please enter a valid email address.";
  if (!EMAIL_RE.test(v)) return "Please enter a valid email address.";
  const local = v.slice(0, v.lastIndexOf("@")).toLowerCase();
  if (DUMMY_EMAIL_LOCALS.has(local)) return "Please enter a real email address.";
  return "";
}

/** Country-specific subscriber digit bounds (longest dial code matched first). */
const COUNTRY_PHONE_RULES = [
  ["+971", "United Arab Emirates", 8, 9],
  ["+966", "Saudi Arabia", 9, 9],
  ["+974", "Qatar", 8, 8],
  ["+965", "Kuwait", 8, 8],
  ["+973", "Bahrain", 8, 8],
  ["+968", "Oman", 8, 8],
  ["+975", "Bhutan", 8, 8],
  ["+977", "Nepal", 10, 10],
  ["+880", "Bangladesh", 10, 10],
  ["+852", "Hong Kong", 8, 8],
  ["+853", "Macau", 8, 8],
  ["+886", "Taiwan", 9, 9],
  ["+353", "Ireland", 7, 10],
  ["+351", "Portugal", 9, 9],
  ["+358", "Finland", 6, 11],
  ["+352", "Luxembourg", 6, 11],
  ["+380", "Ukraine", 9, 9],
  ["+994", "Azerbaijan", 9, 9],
  ["+995", "Georgia", 9, 9],
  ["+996", "Kyrgyzstan", 9, 9],
  ["+998", "Uzbekistan", 9, 9],
  ["+962", "Jordan", 8, 9],
  ["+961", "Lebanon", 7, 8],
  ["+964", "Iraq", 10, 10],
  ["+967", "Yemen", 9, 9],
  ["+234", "Nigeria", 10, 10],
  ["+254", "Kenya", 9, 9],
  ["+212", "Morocco", 9, 9],
  ["+213", "Algeria", 9, 9],
  ["+216", "Tunisia", 8, 8],
  ["+91", "India", 10, 10],
  ["+92", "Pakistan", 10, 10],
  ["+94", "Sri Lanka", 9, 9],
  ["+90", "Turkey", 10, 10],
  ["+98", "Iran", 10, 10],
  ["+86", "China", 10, 11],
  ["+82", "South Korea", 9, 11],
  ["+81", "Japan", 9, 11],
  ["+84", "Vietnam", 9, 10],
  ["+66", "Thailand", 8, 9],
  ["+65", "Singapore", 8, 8],
  ["+64", "New Zealand", 8, 10],
  ["+63", "Philippines", 10, 10],
  ["+62", "Indonesia", 8, 12],
  ["+61", "Australia", 9, 9],
  ["+60", "Malaysia", 8, 10],
  ["+58", "Venezuela", 10, 10],
  ["+57", "Colombia", 10, 10],
  ["+56", "Chile", 9, 9],
  ["+55", "Brazil", 10, 11],
  ["+54", "Argentina", 10, 11],
  ["+52", "Mexico", 10, 10],
  ["+51", "Peru", 9, 9],
  ["+49", "Germany", 7, 12],
  ["+48", "Poland", 9, 9],
  ["+47", "Norway", 8, 8],
  ["+46", "Sweden", 7, 10],
  ["+45", "Denmark", 8, 8],
  ["+44", "United Kingdom", 9, 11],
  ["+43", "Austria", 7, 13],
  ["+41", "Switzerland", 9, 9],
  ["+40", "Romania", 9, 9],
  ["+39", "Italy", 8, 11],
  ["+34", "Spain", 9, 9],
  ["+33", "France", 9, 9],
  ["+32", "Belgium", 8, 9],
  ["+31", "Netherlands", 9, 9],
  ["+30", "Greece", 10, 10],
  ["+27", "South Africa", 9, 9],
  ["+20", "Egypt", 9, 10],
  ["+7", "Russia / Kazakhstan", 10, 10],
  ["+1", "United States / Canada", 10, 10],
];

/** Returns an error message, or "" when the value is acceptable. */
function validatePhone(value, { required = true, countryCode } = {}) {
  const raw = text(value);
  if (!raw) return required ? "Please enter your mobile number." : "";
  if (!/^\+?[\d\s().-]+$/.test(raw)) {
    return "Enter a valid mobile number using digits only.";
  }

  let v = raw;
  if (countryCode && !raw.startsWith("+")) {
    const cc = text(countryCode);
    if (!/^\+[1-9]\d{0,3}$/.test(cc)) {
      return "Enter a valid country code before your mobile number.";
    }
    v = `${cc} ${raw}`;
  }

  const compact = v.replace(/[\s().-]/g, "");
  if (v.startsWith("+") && !/^\+[1-9]\d{5,14}$/.test(compact)) {
    return "Enter a valid country code and mobile number.";
  }

  const digits = v.replace(/\D/g, "");
  let subscriber = digits;

  if (v.startsWith("+")) {
    const rule = COUNTRY_PHONE_RULES.find(([code]) => compact.startsWith(code));
    if (rule) {
      const [code, name, minDigits, maxDigits] = rule;
      subscriber = compact.slice(code.length);
      if (subscriber.length < minDigits || subscriber.length > maxDigits) {
        const range =
          minDigits === maxDigits
            ? `${minDigits} digits`
            : `${minDigits} to ${maxDigits} digits`;
        return `Enter a valid ${name} phone number (${range} after ${code}).`;
      }
    }
  } else if (digits.length === 11 && digits.startsWith("0")) {
    subscriber = digits.slice(1);
  }

  if (digits.length < 7 || digits.length > 15) {
    return "Enter a valid mobile number (7 to 15 digits).";
  }

  if (
    /^(\d)\1+$/.test(digits) ||
    /^(\d)\1+$/.test(subscriber) ||
    /(\d)\1{6,}/.test(digits)
  ) {
    return "Please enter a real mobile number.";
  }
  if (isSequentialDigits(digits) || isAscendingSequential(subscriber)) {
    return "Please enter a real mobile number.";
  }
  return "";
}

/** Returns an error message, or "" when the value is acceptable. */
function validateMessage(value, { required = true } = {}) {
  const v = text(value);
  if (!v) return required ? "Please enter your message." : "";
  if (required && v.length < MIN_MESSAGE_LENGTH) {
    return `Your message must be at least ${MIN_MESSAGE_LENGTH} characters.`;
  }
  if (v.length > MAX_MESSAGE_LENGTH) {
    return `Your message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`;
  }
  return "";
}

function pick(fields, keys) {
  for (const key of keys) {
    const v = fields[key];
    if (v !== undefined && v !== null && String(v).trim() !== "") {
      return String(v).trim();
    }
  }
  return "";
}

function hasAny(fields, keys) {
  return keys.some(
    (key) =>
      fields[key] !== undefined &&
      fields[key] !== null &&
      String(fields[key]).trim() !== "",
  );
}

/**
 * Validates a full enquiry submission.
 * Returns "" when valid, otherwise a user-facing error message.
 */
function validateEnquiry({ type, fields = {} }) {
  const req = REQUIREMENTS[type];
  if (!req) return "Invalid enquiry type.";

  const messageKeys = req.messageKeys || MESSAGE_KEYS;

  // --- Quality checks on any values that were provided -----------------
  if (hasAny(fields, EMAIL_KEYS)) {
    const err = validateEmail(pick(fields, EMAIL_KEYS));
    if (err) return err;
  }

  if (hasAny(fields, NAME_KEYS)) {
    const full = pick(fields, ["Full name", "fullName", "Name", "name"]);
    if (full) {
      const err = validateName(full, { label: "name" });
      if (err) return err;
    } else {
      const first = pick(fields, ["First name", "firstName"]);
      const last = pick(fields, ["Last name", "lastName"]);
      if (first) {
        const err = validateName(first, { label: "first name" });
        if (err) return err;
      }
      if (last) {
        const err = validateName(last, { label: "last name" });
        if (err) return err;
      }
    }
  }

  if (hasAny(fields, PHONE_KEYS)) {
    const err = validatePhone(pick(fields, PHONE_KEYS));
    if (err) return err;
  }

  const providedMessage = pick(fields, [...messageKeys, ...OPTIONAL_MESSAGE_KEYS]);
  if (providedMessage) {
    const optional = OPTIONAL_MESSAGE_KEYS.some((k) => text(fields[k]));
    const err = validateMessage(providedMessage, { required: !optional });
    if (err) return err;
  }

  // --- Required fields per form type ----------------------------------
  if (req.name) {
    const full = pick(fields, ["Full name", "fullName", "Name", "name"]);
    const first = pick(fields, ["First name", "firstName"]);
    const last = pick(fields, ["Last name", "lastName"]);
    if (!full && !first && !last) return "Please enter your name.";
    if (!full && !first) return "Please enter your first name.";
    if (!full && !last && FIRST_LAST_TYPES.has(type)) {
      return "Please enter your last name.";
    }
  }

  if (req.email && !hasAny(fields, EMAIL_KEYS)) {
    return "Please enter your email address.";
  }

  if (req.mobile && !hasAny(fields, PHONE_KEYS)) {
    return "Please enter your mobile number.";
  }

  if (req.message) {
    const msg = pick(fields, messageKeys);
    if (!msg) {
      return req.messageKeys
        ? "Please tell us about yourself."
        : "Please enter your message.";
    }
    const err = validateMessage(msg, { required: true });
    if (err) return err;
  }

  for (const key of req.requiredText || []) {
    if (!text(fields[key])) {
      return `Please fill in “${key}”.`;
    }
    if (text(fields[key]).length > 300) {
      return `“${key}” must be 300 characters or fewer.`;
    }
  }

  return "";
}

module.exports = {
  validateEnquiry,
  validateName,
  validateEmail,
  validatePhone,
  validateMessage,
  REQUIREMENTS,
  EMAIL_RE,
  MAX_MESSAGE_LENGTH,
};
