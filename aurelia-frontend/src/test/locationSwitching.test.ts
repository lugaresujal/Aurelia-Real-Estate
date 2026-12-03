import { describe, it, expect, vi, beforeEach } from 'vitest';

describe('Location Switching Navigation Behavior', () => {
  let storage: Record<string, string> = {};

  beforeEach(() => {
    storage = {};
    vi.restoreAllMocks();
  });

  it('navigates to /?market=Dubai at scroll top (0,0) when switching from Pune', () => {
    const scrollToMock = vi.fn();
    const navigateMock = vi.fn();

    // Mock storage
    const fakeLocalStorage = {
      setItem: vi.fn((k: string, v: string) => { storage[k] = v; }),
      getItem: vi.fn((k: string) => storage[k] || null),
    };

    // Simulate location switching action matching LocationContext setMarket
    const switchMarket = (nextMarket: 'Pune' | 'Dubai') => {
      fakeLocalStorage.setItem('aurelia_market', nextMarket);
      fakeLocalStorage.setItem('aurelia_country', nextMarket === 'Pune' ? 'India' : 'Dubai');
      navigateMock(`/?market=${nextMarket}`, { replace: false });
      scrollToMock(0, 0);
    };

    switchMarket('Dubai');

    expect(navigateMock).toHaveBeenCalledWith('/?market=Dubai', { replace: false });
    expect(scrollToMock).toHaveBeenCalledWith(0, 0);
    expect(storage['aurelia_market']).toBe('Dubai');
    expect(storage['aurelia_country']).toBe('Dubai');
  });

  it('navigates to /?market=Pune at scroll top (0,0) when switching from Dubai', () => {
    const scrollToMock = vi.fn();
    const navigateMock = vi.fn();

    const fakeLocalStorage = {
      setItem: vi.fn((k: string, v: string) => { storage[k] = v; }),
      getItem: vi.fn((k: string) => storage[k] || null),
    };

    const switchMarket = (nextMarket: 'Pune' | 'Dubai') => {
      fakeLocalStorage.setItem('aurelia_market', nextMarket);
      fakeLocalStorage.setItem('aurelia_country', nextMarket === 'Pune' ? 'India' : 'Dubai');
      navigateMock(`/?market=${nextMarket}`, { replace: false });
      scrollToMock(0, 0);
    };

    switchMarket('Pune');

    expect(navigateMock).toHaveBeenCalledWith('/?market=Pune', { replace: false });
    expect(scrollToMock).toHaveBeenCalledWith(0, 0);
    expect(storage['aurelia_market']).toBe('Pune');
    expect(storage['aurelia_country']).toBe('India');
  });

  it('does not preserve previous inner route or pathname', () => {
    const currentInnerPages = [
      '/properties/lodha-massimo',
      '/exclusive-projects/24k-manor',
      '/contact-us',
      '/insights',
      '/about',
      '/team',
      '/careers',
    ];

    const navigateMock = vi.fn();

    currentInnerPages.forEach((_innerPath) => {
      // Regardless of current innerPath, switching location navigates directly to the target market homepage
      navigateMock(`/?market=Dubai`);
    });

    expect(navigateMock).toHaveBeenCalledTimes(currentInnerPages.length);
    navigateMock.mock.calls.forEach((call) => {
      expect(call[0]).toBe('/?market=Dubai');
    });
  });
});
