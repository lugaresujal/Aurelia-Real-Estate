// Company-wide contact details. Edit here and the whole site updates.
export const SITE = {
  name: 'Aurelia Real Estate Company',
  tagline: 'Beyond Properties. Beyond Expectations.',
  phones: [
    { label: 'India', display: '+91 86239 80239', href: 'tel:+918623980239' },
    { label: 'UAE', display: '+971 585150487', href: 'tel:+971585150487' },
  ],
  offices: [
    { city: 'Pune', address: 'Camp, Pune - 411001, Maharashtra, India' },
    { city: 'Dubai', address: 'Business Bay, Dubai, United Arab Emirates' },
  ],
  emails: {
    Pune: 'pune@aureliarealestate.com',
    Dubai: 'dubai@aureliarealestate.com',
    general: 'info@aureliarealestate.com',
  },
  whatsapp: 'https://wa.me/918623980239',
  whatsappPune: 'https://wa.me/918623980239',
  whatsappDubai: 'https://wa.me/971585150487',
  socials: { linkedin: '#', instagram: '#', youtube: '#', facebook: '#' },
};

export const SITE_LOCATION = {
  Pune: {
    city: 'Pune',
    country: 'India',
    address: 'Camp, Pune - 411001, Maharashtra, India',
    topBarLocation: 'Pune, Maharashtra, India',
    phone: SITE.phones[0],
    email: 'pune@aureliarealestate.com',
    whatsapp: SITE.whatsappPune,
    currency: '₹' as const,
    currencyName: 'INR',
    footerTagline: 'Beyond Properties. Beyond Expectations. Premium real estate across Pune, Maharashtra — from first search to final handover.',
  },
  Dubai: {
    city: 'Dubai',
    country: 'UAE',
    address: 'Business Bay, Dubai, United Arab Emirates',
    topBarLocation: 'Business Bay, Dubai, UAE',
    phone: SITE.phones[1],
    email: 'dubai@aureliarealestate.com',
    whatsapp: SITE.whatsappDubai,
    currency: 'AED' as const,
    currencyName: 'AED',
    footerTagline: 'Beyond Properties. Beyond Expectations. Premium real estate across Dubai, UAE — from first search to final handover.',
  },
};

// Navbar market tabs: each tab opens that market's properties and shows its own contact number.
export const MARKETS = [
  { key: 'Pune', to: '/properties?market=Pune', phone: SITE.phones[0] },
  { key: 'Dubai', to: '/properties?market=Dubai', phone: SITE.phones[1] },
];
