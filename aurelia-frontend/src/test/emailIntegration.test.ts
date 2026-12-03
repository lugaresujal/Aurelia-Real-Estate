import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/api/client', () => ({
  post: vi.fn().mockResolvedValue({ ok: true }),
}));

import { submitEnquiry } from '@/api/enquiries';
import { post } from '@/api/client';

const mockedPost = vi.mocked(post);

describe('Email integration payload (backend /enquiries)', () => {
  beforeEach(() => {
    mockedPost.mockClear();
    (globalThis as { location?: unknown }).location = {
      hash: '#/contact-us',
    };
  });

  it('sends India (Pune) tab details to the backend', async () => {
    await submitEnquiry(
      'contact',
      {
        'First name': 'Rahul',
        'Last name': 'Sharma',
        Email: 'rahul@example.com',
        Mobile: '+91 98765 43210',
        Message: 'Interested in 3 BHK in Baner.',
      },
      { market: 'Pune', country: 'India' },
    );

    expect(mockedPost).toHaveBeenCalledWith(
      '/enquiries',
      expect.objectContaining({
        type: 'contact',
        market: 'Pune',
        country: 'India',
        Email: 'rahul@example.com',
        Mobile: '+91 98765 43210',
      }),
    );
  });

  it('sends Dubai tab + property details to the backend', async () => {
    await submitEnquiry(
      'project',
      {
        'Full name': 'Sara Al-Maktoum',
        Email: 'sara@example.com',
        Mobile: '+971 50 1234567',
        Message: 'Requesting brochure.',
      },
      {
        market: 'Dubai',
        country: 'Dubai',
        propertyOrProject: 'Palm Jebel Ali (Jebel Ali, Dubai)',
      },
    );

    expect(mockedPost).toHaveBeenCalledWith(
      '/enquiries',
      expect.objectContaining({
        type: 'project',
        market: 'Dubai',
        country: 'Dubai',
        propertyOrProject: 'Palm Jebel Ali (Jebel Ali, Dubai)',
        'Full name': 'Sara Al-Maktoum',
      }),
    );
  });

  it('keeps every enquiry type supported by the backend', async () => {
    const types = [
      'contact',
      'property',
      'project',
      'list-property',
      'management',
      'career',
    ] as const;

    for (const type of types) {
      // eslint-disable-next-line no-await-in-loop
      await submitEnquiry(type, { Email: 'user@example.com' }, { market: 'Pune' });
      expect(mockedPost).toHaveBeenLastCalledWith(
        '/enquiries',
        expect.objectContaining({ type, market: 'Pune' }),
      );
    }
  });
});
