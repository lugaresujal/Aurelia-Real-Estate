import { describe, it, expect } from 'vitest';
import {
  validateName,
  validateEmail,
  validatePhone,
  validateMessage,
  validateFields,
} from '@/lib/validation';
import { NAME_FIELDS, MESSAGE_FIELD, ENQUIRY_FIELDS, LIST_PROPERTY_FIELDS, CAREER_FIELDS } from '@/data/forms';

describe('Name validation', () => {
  it('accepts real names', () => {
    expect(validateName('Rahul Sharma')).toBe('');
    expect(validateName('Sara Al-Maktoum')).toBe('');
    expect(validateName('  Vikram   Patil  ')).toBe('');
  });

  it('rejects empty, whitespace-only and short names', () => {
    expect(validateName('')).not.toBe('');
    expect(validateName('   ')).not.toBe('');
    expect(validateName('a')).not.toBe('');
    expect(validateName('x'.repeat(81))).not.toBe('');
  });

  it('rejects dummy and invalid names', () => {
    expect(validateName('test')).not.toBe('');
    expect(validateName('abc')).not.toBe('');
    expect(validateName('asdf')).not.toBe('');
    expect(validateName('12345')).not.toBe('');
    expect(validateName('aaaa')).not.toBe('');
    expect(validateName('Rahul123')).not.toBe('');
    expect(validateName('Test User')).not.toBe('');
    expect(validateName('Dummy Name')).not.toBe('');
  });
});

describe('Email validation', () => {
  it('accepts real email formats and trims spaces', () => {
    expect(validateEmail('rahul@example.com')).toBe('');
    expect(validateEmail('  rahul@example.com  ')).toBe('');
    expect(validateEmail('name.lastname+tag@sub.example.co')).toBe('');
  });

  it('rejects invalid and obviously fake emails', () => {
    expect(validateEmail('')).not.toBe('');
    expect(validateEmail('not-an-email')).not.toBe('');
    expect(validateEmail('a@b')).not.toBe('');
    expect(validateEmail('a@b.c')).not.toBe('');
    expect(validateEmail('test@test.com')).not.toBe('');
    expect(validateEmail('fake@gmail.com')).not.toBe('');
    expect(validateEmail('asdf@qwerty.com')).not.toBe('');
    expect(validateEmail('two..dots@example.com')).not.toBe('');
    expect(validateEmail('space in@example.com')).not.toBe('');
  });
});

describe('Mobile number validation', () => {
  it('accepts legitimate Indian and international numbers', () => {
    expect(validatePhone('+91 98765 43210')).toBe('');
    expect(validatePhone('9822012345')).toBe('');
    expect(validatePhone('+971 50 1234567')).toBe('');
    expect(validatePhone('+971529998888')).toBe('');
    expect(validatePhone('+1 (415) 555-2671')).toBe('');
    expect(validatePhone('98765 43210', { countryCode: '+91' })).toBe('');
    expect(validatePhone('50 123 4567', { countryCode: '+971' })).toBe('');
  });

  it('rejects dummy, repeated-digit and invalid numbers', () => {
    expect(validatePhone('')).not.toBe('');
    expect(validatePhone('0000000000')).not.toBe('');
    expect(validatePhone('9999999999')).not.toBe('');
    expect(validatePhone('1111111111')).not.toBe('');
    expect(validatePhone('1234567890')).not.toBe('');
    expect(validatePhone('+91 9999999999')).not.toBe('');
    expect(validatePhone('+91 0000000000')).not.toBe('');
    expect(validatePhone('+91 1234567890')).not.toBe('');
    expect(validatePhone('+971 50 0000000')).not.toBe('');
    expect(validatePhone('+91 12345')).not.toBe('');
    expect(validatePhone('+971 1234')).not.toBe('');
    expect(validatePhone('9999999999', { countryCode: '+91' })).not.toBe('');
    expect(validatePhone('abcdefghij')).not.toBe('');
    expect(validatePhone('98765#4321')).not.toBe('');
    expect(validatePhone('12345')).not.toBe('');
    expect(validatePhone('+09123456789')).not.toBe('');
  });
});

describe('Message validation', () => {
  it('accepts reasonable messages', () => {
    expect(validateMessage('Interested in a 3 BHK in Baner.')).toBe('');
    expect(validateMessage('', { required: false })).toBe(''); // optional field
  });

  it('rejects empty, too short and too long required messages', () => {
    expect(validateMessage('', { required: true })).not.toBe('');
    expect(validateMessage('    ', { required: true })).not.toBe('');
    expect(validateMessage('hi', { required: true })).not.toBe('');
    expect(validateMessage('x'.repeat(2001), { required: true })).not.toBe('');
  });
});

describe('Full form validation (field definitions)', () => {
  const validContact = {
    'First name': 'Rahul',
    'Last name': 'Sharma',
    Email: 'rahul@example.com',
    Mobile: '+91 98765 43210',
    Message: 'Interested in 3 BHK in Baner.',
  };

  it('accepts a valid contact form (First/Last/Email/Mobile/Message)', () => {
    expect(validateFields([...NAME_FIELDS, MESSAGE_FIELD], validContact)).toEqual({});
  });

  it('flags a missing mobile number', () => {
    const data = { ...validContact };
    delete (data as Record<string, string>).Mobile;
    const errors = validateFields([...NAME_FIELDS, MESSAGE_FIELD], data);
    expect(errors.Mobile).toMatch(/mobile number/i);
  });

  it('flags an invalid email', () => {
    const errors = validateFields([...NAME_FIELDS, MESSAGE_FIELD], {
      ...validContact,
      Email: 'not-an-email',
    });
    expect(errors.Email).toMatch(/valid email/i);
  });

  it('flags a dummy name', () => {
    const errors = validateFields([...NAME_FIELDS, MESSAGE_FIELD], {
      ...validContact,
      'First name': 'test',
    });
    expect(errors['First name']).toMatch(/real/i);
  });

  it('flags a whitespace-only message', () => {
    const errors = validateFields([...NAME_FIELDS, MESSAGE_FIELD], {
      ...validContact,
      Message: '   ',
    });
    expect(errors.Message).toMatch(/message/i);
  });

  it('accepts a valid property/project enquiry form', () => {
    expect(
      validateFields(ENQUIRY_FIELDS, {
        'Full name': 'Sara Al-Maktoum',
        Email: 'sara@example.com',
        Mobile: '+971 50 1234567',
        Message: 'Requesting the brochure and payment plan.',
      }),
    ).toEqual({});
  });

  it('requires the list-property dropdowns', () => {
    const errors = validateFields(LIST_PROPERTY_FIELDS, {
      'I want to': '',
      'I am a': 'Property owner',
      'First name': 'Suresh',
      'Last name': 'Joshi',
      Email: 'suresh@example.com',
      Mobile: '9860011223',
      'Property location': 'Koregaon Park, Pune',
      'Property type': '',
      'Additional details (optional)': '',
    });
    expect(errors['I want to']).toMatch(/select/i);
    expect(errors['Property type']).toMatch(/select/i);
  });

  it('accepts a valid career application', () => {
    expect(
      validateFields(CAREER_FIELDS, {
        'First name': 'Neha',
        'Last name': 'Kulkarni',
        Email: 'neha@example.com',
        Mobile: '9765432101',
        'Role you’re applying for': 'Property Consultant',
        'Tell us about yourself': '5 years in real estate sales.',
      }),
    ).toEqual({});
  });
});
