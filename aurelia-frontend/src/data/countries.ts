export interface CountryOption {
  iso: string;
  name: string;
  dialCode: string;
  minDigits: number;
  maxDigits: number;
  aliases?: string;
}

/**
 * International countries and ITU-T dialing codes with subscriber digit bounds.
 * Featured markets (GCC, India, major global hubs) appear first, followed by
 * all other countries alphabetically.
 */
export const COUNTRIES: CountryOption[] = [
  // Featured / primary markets (matching regional priority)
  { iso: 'AE', name: 'United Arab Emirates', dialCode: '+971', minDigits: 8, maxDigits: 9, aliases: 'UAE Dubai Abu Dhabi' },
  { iso: 'SA', name: 'Saudi Arabia', dialCode: '+966', minDigits: 9, maxDigits: 9, aliases: 'KSA Riyadh' },
  { iso: 'QA', name: 'Qatar', dialCode: '+974', minDigits: 8, maxDigits: 8, aliases: 'Doha' },
  { iso: 'KW', name: 'Kuwait', dialCode: '+965', minDigits: 8, maxDigits: 8 },
  { iso: 'BH', name: 'Bahrain', dialCode: '+973', minDigits: 8, maxDigits: 8 },
  { iso: 'OM', name: 'Oman', dialCode: '+968', minDigits: 8, maxDigits: 8 },
  { iso: 'IN', name: 'India', dialCode: '+91', minDigits: 10, maxDigits: 10, aliases: 'Bharat Pune Mumbai' },
  { iso: 'GB', name: 'United Kingdom', dialCode: '+44', minDigits: 9, maxDigits: 11, aliases: 'UK Britain England' },
  { iso: 'US', name: 'United States', dialCode: '+1', minDigits: 10, maxDigits: 10, aliases: 'USA America' },
  { iso: 'SG', name: 'Singapore', dialCode: '+65', minDigits: 8, maxDigits: 8 },
  { iso: 'AU', name: 'Australia', dialCode: '+61', minDigits: 9, maxDigits: 9 },
  { iso: 'CA', name: 'Canada', dialCode: '+1', minDigits: 10, maxDigits: 10 },
  { iso: 'DE', name: 'Germany', dialCode: '+49', minDigits: 7, maxDigits: 12, aliases: 'Deutschland' },
  { iso: 'FR', name: 'France', dialCode: '+33', minDigits: 9, maxDigits: 9 },

  // Alphabetical international list
  { iso: 'AF', name: 'Afghanistan', dialCode: '+93', minDigits: 9, maxDigits: 9 },
  { iso: 'AL', name: 'Albania', dialCode: '+355', minDigits: 8, maxDigits: 9 },
  { iso: 'DZ', name: 'Algeria', dialCode: '+213', minDigits: 9, maxDigits: 9 },
  { iso: 'AD', name: 'Andorra', dialCode: '+376', minDigits: 6, maxDigits: 9 },
  { iso: 'AO', name: 'Angola', dialCode: '+244', minDigits: 9, maxDigits: 9 },
  { iso: 'AG', name: 'Antigua and Barbuda', dialCode: '+1268', minDigits: 7, maxDigits: 7 },
  { iso: 'AR', name: 'Argentina', dialCode: '+54', minDigits: 10, maxDigits: 11 },
  { iso: 'AM', name: 'Armenia', dialCode: '+374', minDigits: 8, maxDigits: 8 },
  { iso: 'AW', name: 'Aruba', dialCode: '+297', minDigits: 7, maxDigits: 7 },
  { iso: 'AT', name: 'Austria', dialCode: '+43', minDigits: 7, maxDigits: 13 },
  { iso: 'AZ', name: 'Azerbaijan', dialCode: '+994', minDigits: 9, maxDigits: 9 },
  { iso: 'BS', name: 'Bahamas', dialCode: '+1242', minDigits: 7, maxDigits: 7 },
  { iso: 'BD', name: 'Bangladesh', dialCode: '+880', minDigits: 10, maxDigits: 10 },
  { iso: 'BB', name: 'Barbados', dialCode: '+1246', minDigits: 7, maxDigits: 7 },
  { iso: 'BY', name: 'Belarus', dialCode: '+375', minDigits: 9, maxDigits: 9 },
  { iso: 'BE', name: 'Belgium', dialCode: '+32', minDigits: 8, maxDigits: 9 },
  { iso: 'BZ', name: 'Belize', dialCode: '+501', minDigits: 7, maxDigits: 7 },
  { iso: 'BJ', name: 'Benin', dialCode: '+229', minDigits: 8, maxDigits: 10 },
  { iso: 'BM', name: 'Bermuda', dialCode: '+1441', minDigits: 7, maxDigits: 7 },
  { iso: 'BT', name: 'Bhutan', dialCode: '+975', minDigits: 8, maxDigits: 8 },
  { iso: 'BO', name: 'Bolivia', dialCode: '+591', minDigits: 8, maxDigits: 8 },
  { iso: 'BA', name: 'Bosnia and Herzegovina', dialCode: '+387', minDigits: 8, maxDigits: 9 },
  { iso: 'BW', name: 'Botswana', dialCode: '+267', minDigits: 7, maxDigits: 8 },
  { iso: 'BR', name: 'Brazil', dialCode: '+55', minDigits: 10, maxDigits: 11 },
  { iso: 'BN', name: 'Brunei', dialCode: '+673', minDigits: 7, maxDigits: 7 },
  { iso: 'BG', name: 'Bulgaria', dialCode: '+359', minDigits: 8, maxDigits: 9 },
  { iso: 'BF', name: 'Burkina Faso', dialCode: '+226', minDigits: 8, maxDigits: 8 },
  { iso: 'BI', name: 'Burundi', dialCode: '+257', minDigits: 8, maxDigits: 8 },
  { iso: 'KH', name: 'Cambodia', dialCode: '+855', minDigits: 8, maxDigits: 9 },
  { iso: 'CM', name: 'Cameroon', dialCode: '+237', minDigits: 9, maxDigits: 9 },
  { iso: 'CV', name: 'Cape Verde', dialCode: '+238', minDigits: 7, maxDigits: 7 },
  { iso: 'KY', name: 'Cayman Islands', dialCode: '+1345', minDigits: 7, maxDigits: 7 },
  { iso: 'CF', name: 'Central African Republic', dialCode: '+236', minDigits: 8, maxDigits: 8 },
  { iso: 'TD', name: 'Chad', dialCode: '+235', minDigits: 8, maxDigits: 8 },
  { iso: 'CL', name: 'Chile', dialCode: '+56', minDigits: 9, maxDigits: 9 },
  { iso: 'CN', name: 'China', dialCode: '+86', minDigits: 10, maxDigits: 11 },
  { iso: 'CO', name: 'Colombia', dialCode: '+57', minDigits: 10, maxDigits: 10 },
  { iso: 'KM', name: 'Comoros', dialCode: '+269', minDigits: 7, maxDigits: 7 },
  { iso: 'CG', name: 'Congo', dialCode: '+242', minDigits: 9, maxDigits: 9 },
  { iso: 'CD', name: 'Congo (DRC)', dialCode: '+243', minDigits: 9, maxDigits: 9 },
  { iso: 'CR', name: 'Costa Rica', dialCode: '+506', minDigits: 8, maxDigits: 8 },
  { iso: 'HR', name: 'Croatia', dialCode: '+385', minDigits: 8, maxDigits: 9 },
  { iso: 'CU', name: 'Cuba', dialCode: '+53', minDigits: 8, maxDigits: 8 },
  { iso: 'CY', name: 'Cyprus', dialCode: '+357', minDigits: 8, maxDigits: 8 },
  { iso: 'CZ', name: 'Czech Republic', dialCode: '+420', minDigits: 9, maxDigits: 9, aliases: 'Czechia' },
  { iso: 'DK', name: 'Denmark', dialCode: '+45', minDigits: 8, maxDigits: 8 },
  { iso: 'DJ', name: 'Djibouti', dialCode: '+253', minDigits: 8, maxDigits: 8 },
  { iso: 'DM', name: 'Dominica', dialCode: '+1767', minDigits: 7, maxDigits: 7 },
  { iso: 'DO', name: 'Dominican Republic', dialCode: '+1809', minDigits: 7, maxDigits: 7 },
  { iso: 'EC', name: 'Ecuador', dialCode: '+593', minDigits: 9, maxDigits: 9 },
  { iso: 'EG', name: 'Egypt', dialCode: '+20', minDigits: 9, maxDigits: 10 },
  { iso: 'SV', name: 'El Salvador', dialCode: '+503', minDigits: 8, maxDigits: 8 },
  { iso: 'GQ', name: 'Equatorial Guinea', dialCode: '+240', minDigits: 9, maxDigits: 9 },
  { iso: 'ER', name: 'Eritrea', dialCode: '+291', minDigits: 7, maxDigits: 7 },
  { iso: 'EE', name: 'Estonia', dialCode: '+372', minDigits: 7, maxDigits: 8 },
  { iso: 'SZ', name: 'Eswatini', dialCode: '+268', minDigits: 8, maxDigits: 8 },
  { iso: 'ET', name: 'Ethiopia', dialCode: '+251', minDigits: 9, maxDigits: 9 },
  { iso: 'FJ', name: 'Fiji', dialCode: '+679', minDigits: 7, maxDigits: 7 },
  { iso: 'FI', name: 'Finland', dialCode: '+358', minDigits: 6, maxDigits: 11 },
  { iso: 'GA', name: 'Gabon', dialCode: '+241', minDigits: 7, maxDigits: 8 },
  { iso: 'GM', name: 'Gambia', dialCode: '+220', minDigits: 7, maxDigits: 7 },
  { iso: 'GE', name: 'Georgia', dialCode: '+995', minDigits: 9, maxDigits: 9 },
  { iso: 'GH', name: 'Ghana', dialCode: '+233', minDigits: 9, maxDigits: 9 },
  { iso: 'GI', name: 'Gibraltar', dialCode: '+350', minDigits: 8, maxDigits: 8 },
  { iso: 'GR', name: 'Greece', dialCode: '+30', minDigits: 10, maxDigits: 10 },
  { iso: 'GD', name: 'Grenada', dialCode: '+1473', minDigits: 7, maxDigits: 7 },
  { iso: 'GT', name: 'Guatemala', dialCode: '+502', minDigits: 8, maxDigits: 8 },
  { iso: 'GN', name: 'Guinea', dialCode: '+224', minDigits: 8, maxDigits: 9 },
  { iso: 'GW', name: 'Guinea-Bissau', dialCode: '+245', minDigits: 7, maxDigits: 9 },
  { iso: 'GY', name: 'Guyana', dialCode: '+592', minDigits: 7, maxDigits: 7 },
  { iso: 'HT', name: 'Haiti', dialCode: '+509', minDigits: 8, maxDigits: 8 },
  { iso: 'HN', name: 'Honduras', dialCode: '+504', minDigits: 8, maxDigits: 8 },
  { iso: 'HK', name: 'Hong Kong', dialCode: '+852', minDigits: 8, maxDigits: 8 },
  { iso: 'HU', name: 'Hungary', dialCode: '+36', minDigits: 8, maxDigits: 9 },
  { iso: 'IS', name: 'Iceland', dialCode: '+354', minDigits: 7, maxDigits: 9 },
  { iso: 'ID', name: 'Indonesia', dialCode: '+62', minDigits: 8, maxDigits: 12 },
  { iso: 'IR', name: 'Iran', dialCode: '+98', minDigits: 10, maxDigits: 10 },
  { iso: 'IQ', name: 'Iraq', dialCode: '+964', minDigits: 10, maxDigits: 10 },
  { iso: 'IE', name: 'Ireland', dialCode: '+353', minDigits: 7, maxDigits: 10 },
  { iso: 'IL', name: 'Israel', dialCode: '+972', minDigits: 8, maxDigits: 9 },
  { iso: 'IT', name: 'Italy', dialCode: '+39', minDigits: 8, maxDigits: 11 },
  { iso: 'CI', name: 'Ivory Coast', dialCode: '+225', minDigits: 8, maxDigits: 10, aliases: "Cote d'Ivoire" },
  { iso: 'JM', name: 'Jamaica', dialCode: '+1876', minDigits: 7, maxDigits: 7 },
  { iso: 'JP', name: 'Japan', dialCode: '+81', minDigits: 9, maxDigits: 11 },
  { iso: 'JO', name: 'Jordan', dialCode: '+962', minDigits: 8, maxDigits: 9 },
  { iso: 'KZ', name: 'Kazakhstan', dialCode: '+7', minDigits: 10, maxDigits: 10 },
  { iso: 'KE', name: 'Kenya', dialCode: '+254', minDigits: 9, maxDigits: 9 },
  { iso: 'KI', name: 'Kiribati', dialCode: '+686', minDigits: 5, maxDigits: 8 },
  { iso: 'XK', name: 'Kosovo', dialCode: '+383', minDigits: 8, maxDigits: 8 },
  { iso: 'KG', name: 'Kyrgyzstan', dialCode: '+996', minDigits: 9, maxDigits: 9 },
  { iso: 'LA', name: 'Laos', dialCode: '+856', minDigits: 8, maxDigits: 10 },
  { iso: 'LV', name: 'Latvia', dialCode: '+371', minDigits: 8, maxDigits: 8 },
  { iso: 'LB', name: 'Lebanon', dialCode: '+961', minDigits: 7, maxDigits: 8 },
  { iso: 'LS', name: 'Lesotho', dialCode: '+266', minDigits: 8, maxDigits: 8 },
  { iso: 'LR', name: 'Liberia', dialCode: '+231', minDigits: 7, maxDigits: 9 },
  { iso: 'LY', name: 'Libya', dialCode: '+218', minDigits: 9, maxDigits: 9 },
  { iso: 'LI', name: 'Liechtenstein', dialCode: '+423', minDigits: 7, maxDigits: 9 },
  { iso: 'LT', name: 'Lithuania', dialCode: '+370', minDigits: 8, maxDigits: 8 },
  { iso: 'LU', name: 'Luxembourg', dialCode: '+352', minDigits: 6, maxDigits: 11 },
  { iso: 'MO', name: 'Macau', dialCode: '+853', minDigits: 8, maxDigits: 8 },
  { iso: 'MG', name: 'Madagascar', dialCode: '+261', minDigits: 9, maxDigits: 9 },
  { iso: 'MW', name: 'Malawi', dialCode: '+265', minDigits: 7, maxDigits: 9 },
  { iso: 'MY', name: 'Malaysia', dialCode: '+60', minDigits: 8, maxDigits: 10 },
  { iso: 'MV', name: 'Maldives', dialCode: '+960', minDigits: 7, maxDigits: 7 },
  { iso: 'ML', name: 'Mali', dialCode: '+223', minDigits: 8, maxDigits: 8 },
  { iso: 'MT', name: 'Malta', dialCode: '+356', minDigits: 8, maxDigits: 8 },
  { iso: 'MR', name: 'Mauritania', dialCode: '+222', minDigits: 8, maxDigits: 8 },
  { iso: 'MU', name: 'Mauritius', dialCode: '+230', minDigits: 7, maxDigits: 8 },
  { iso: 'MX', name: 'Mexico', dialCode: '+52', minDigits: 10, maxDigits: 10 },
  { iso: 'MD', name: 'Moldova', dialCode: '+373', minDigits: 8, maxDigits: 8 },
  { iso: 'MC', name: 'Monaco', dialCode: '+377', minDigits: 8, maxDigits: 9 },
  { iso: 'MN', name: 'Mongolia', dialCode: '+976', minDigits: 8, maxDigits: 8 },
  { iso: 'ME', name: 'Montenegro', dialCode: '+382', minDigits: 8, maxDigits: 8 },
  { iso: 'MA', name: 'Morocco', dialCode: '+212', minDigits: 9, maxDigits: 9 },
  { iso: 'MZ', name: 'Mozambique', dialCode: '+258', minDigits: 9, maxDigits: 9 },
  { iso: 'MM', name: 'Myanmar', dialCode: '+95', minDigits: 8, maxDigits: 10 },
  { iso: 'NA', name: 'Namibia', dialCode: '+264', minDigits: 8, maxDigits: 9 },
  { iso: 'NP', name: 'Nepal', dialCode: '+977', minDigits: 10, maxDigits: 10 },
  { iso: 'NL', name: 'Netherlands', dialCode: '+31', minDigits: 9, maxDigits: 9, aliases: 'Holland' },
  { iso: 'NZ', name: 'New Zealand', dialCode: '+64', minDigits: 8, maxDigits: 10 },
  { iso: 'NI', name: 'Nicaragua', dialCode: '+505', minDigits: 8, maxDigits: 8 },
  { iso: 'NE', name: 'Niger', dialCode: '+227', minDigits: 8, maxDigits: 8 },
  { iso: 'NG', name: 'Nigeria', dialCode: '+234', minDigits: 10, maxDigits: 10 },
  { iso: 'MK', name: 'North Macedonia', dialCode: '+389', minDigits: 8, maxDigits: 8 },
  { iso: 'NO', name: 'Norway', dialCode: '+47', minDigits: 8, maxDigits: 8 },
  { iso: 'PK', name: 'Pakistan', dialCode: '+92', minDigits: 10, maxDigits: 10 },
  { iso: 'PS', name: 'Palestine', dialCode: '+970', minDigits: 9, maxDigits: 9 },
  { iso: 'PA', name: 'Panama', dialCode: '+507', minDigits: 7, maxDigits: 8 },
  { iso: 'PG', name: 'Papua New Guinea', dialCode: '+675', minDigits: 7, maxDigits: 8 },
  { iso: 'PY', name: 'Paraguay', dialCode: '+595', minDigits: 9, maxDigits: 9 },
  { iso: 'PE', name: 'Peru', dialCode: '+51', minDigits: 9, maxDigits: 9 },
  { iso: 'PH', name: 'Philippines', dialCode: '+63', minDigits: 10, maxDigits: 10 },
  { iso: 'PL', name: 'Poland', dialCode: '+48', minDigits: 9, maxDigits: 9 },
  { iso: 'PT', name: 'Portugal', dialCode: '+351', minDigits: 9, maxDigits: 9 },
  { iso: 'PR', name: 'Puerto Rico', dialCode: '+1787', minDigits: 7, maxDigits: 7 },
  { iso: 'RO', name: 'Romania', dialCode: '+40', minDigits: 9, maxDigits: 9 },
  { iso: 'RU', name: 'Russia', dialCode: '+7', minDigits: 10, maxDigits: 10 },
  { iso: 'RW', name: 'Rwanda', dialCode: '+250', minDigits: 9, maxDigits: 9 },
  { iso: 'LC', name: 'Saint Lucia', dialCode: '+1758', minDigits: 7, maxDigits: 7 },
  { iso: 'WS', name: 'Samoa', dialCode: '+685', minDigits: 5, maxDigits: 7 },
  { iso: 'SM', name: 'San Marino', dialCode: '+378', minDigits: 6, maxDigits: 10 },
  { iso: 'SN', name: 'Senegal', dialCode: '+221', minDigits: 9, maxDigits: 9 },
  { iso: 'RS', name: 'Serbia', dialCode: '+381', minDigits: 8, maxDigits: 9 },
  { iso: 'SC', name: 'Seychelles', dialCode: '+248', minDigits: 7, maxDigits: 7 },
  { iso: 'SL', name: 'Sierra Leone', dialCode: '+232', minDigits: 8, maxDigits: 8 },
  { iso: 'SK', name: 'Slovakia', dialCode: '+421', minDigits: 9, maxDigits: 9 },
  { iso: 'SI', name: 'Slovenia', dialCode: '+386', minDigits: 8, maxDigits: 8 },
  { iso: 'SO', name: 'Somalia', dialCode: '+252', minDigits: 7, maxDigits: 9 },
  { iso: 'ZA', name: 'South Africa', dialCode: '+27', minDigits: 9, maxDigits: 9 },
  { iso: 'KR', name: 'South Korea', dialCode: '+82', minDigits: 9, maxDigits: 11 },
  { iso: 'SS', name: 'South Sudan', dialCode: '+211', minDigits: 9, maxDigits: 9 },
  { iso: 'ES', name: 'Spain', dialCode: '+34', minDigits: 9, maxDigits: 9 },
  { iso: 'LK', name: 'Sri Lanka', dialCode: '+94', minDigits: 9, maxDigits: 9 },
  { iso: 'SD', name: 'Sudan', dialCode: '+249', minDigits: 9, maxDigits: 9 },
  { iso: 'SR', name: 'Suriname', dialCode: '+597', minDigits: 6, maxDigits: 7 },
  { iso: 'SE', name: 'Sweden', dialCode: '+46', minDigits: 7, maxDigits: 10 },
  { iso: 'CH', name: 'Switzerland', dialCode: '+41', minDigits: 9, maxDigits: 9 },
  { iso: 'SY', name: 'Syria', dialCode: '+963', minDigits: 8, maxDigits: 9 },
  { iso: 'TW', name: 'Taiwan', dialCode: '+886', minDigits: 9, maxDigits: 9 },
  { iso: 'TJ', name: 'Tajikistan', dialCode: '+992', minDigits: 9, maxDigits: 9 },
  { iso: 'TZ', name: 'Tanzania', dialCode: '+255', minDigits: 9, maxDigits: 9 },
  { iso: 'TH', name: 'Thailand', dialCode: '+66', minDigits: 8, maxDigits: 9 },
  { iso: 'TG', name: 'Togo', dialCode: '+228', minDigits: 8, maxDigits: 8 },
  { iso: 'TO', name: 'Tonga', dialCode: '+676', minDigits: 5, maxDigits: 7 },
  { iso: 'TT', name: 'Trinidad and Tobago', dialCode: '+1868', minDigits: 7, maxDigits: 7 },
  { iso: 'TN', name: 'Tunisia', dialCode: '+216', minDigits: 8, maxDigits: 8 },
  { iso: 'TR', name: 'Turkey', dialCode: '+90', minDigits: 10, maxDigits: 10, aliases: 'Turkiye' },
  { iso: 'TM', name: 'Turkmenistan', dialCode: '+993', minDigits: 8, maxDigits: 8 },
  { iso: 'UG', name: 'Uganda', dialCode: '+256', minDigits: 9, maxDigits: 9 },
  { iso: 'UA', name: 'Ukraine', dialCode: '+380', minDigits: 9, maxDigits: 9 },
  { iso: 'UY', name: 'Uruguay', dialCode: '+598', minDigits: 8, maxDigits: 8 },
  { iso: 'UZ', name: 'Uzbekistan', dialCode: '+998', minDigits: 9, maxDigits: 9 },
  { iso: 'VU', name: 'Vanuatu', dialCode: '+678', minDigits: 5, maxDigits: 7 },
  { iso: 'VE', name: 'Venezuela', dialCode: '+58', minDigits: 10, maxDigits: 10 },
  { iso: 'VN', name: 'Vietnam', dialCode: '+84', minDigits: 9, maxDigits: 10 },
  { iso: 'YE', name: 'Yemen', dialCode: '+967', minDigits: 9, maxDigits: 9 },
  { iso: 'ZM', name: 'Zambia', dialCode: '+260', minDigits: 9, maxDigits: 9 },
  { iso: 'ZW', name: 'Zimbabwe', dialCode: '+263', minDigits: 9, maxDigits: 9 },
];

export function defaultCountryForMarket(market?: string): CountryOption {
  const iso = market === 'Dubai' ? 'AE' : 'IN';
  return COUNTRIES.find((c) => c.iso === iso) || COUNTRIES[0];
}

export function findCountryByIso(iso?: string): CountryOption | undefined {
  if (!iso) return undefined;
  const upper = iso.trim().toUpperCase();
  return COUNTRIES.find((c) => c.iso === upper);
}

export function findCountryByDialCode(dialCode?: string): CountryOption | undefined {
  if (!dialCode) return undefined;
  const normalized = dialCode.trim().startsWith('+') ? dialCode.trim() : `+${dialCode.trim()}`;
  return COUNTRIES.find((c) => c.dialCode === normalized);
}

/**
 * Matches a search query against country name, ISO code, dialing code (with or
 * without '+'), or aliases.
 */
export function filterCountries(query: string): CountryOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return COUNTRIES;
  const qDigits = q.replace(/^\+/, '');
  return COUNTRIES.filter((c) => {
    const codeDigits = c.dialCode.slice(1);
    return (
      c.name.toLowerCase().includes(q) ||
      c.iso.toLowerCase() === q ||
      c.dialCode.toLowerCase().includes(q) ||
      (qDigits.length > 0 && /^\d+$/.test(qDigits) && codeDigits.startsWith(qDigits)) ||
      Boolean(c.aliases && c.aliases.toLowerCase().includes(q))
    );
  });
}

/**
 * Formats the combined international phone number sent to the backend & WhatsApp,
 * avoiding duplicate country codes if the user pasted a full "+CC ..." number.
 */
export function formatInternationalPhone(dialCode: string, national: string): string {
  const trimmed = national.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('+')) return trimmed;
  return `${dialCode} ${trimmed}`;
}

/**
 * Detects a matching country when a user types or pastes a full "+..." number.
 * Uses longest-prefix match so e.g. +971 matches before +9, +1868 before +1.
 */
export function detectCountryFromInput(input: string): {
  country: CountryOption;
  national: string;
} | null {
  const trimmed = input.trim();
  if (!trimmed.startsWith('+')) return null;
  const compact = trimmed.replace(/[\s().-]/g, '');
  if (compact.length < 2) return null;

  const sorted = [...COUNTRIES].sort((a, b) => b.dialCode.length - a.dialCode.length);
  for (const country of sorted) {
    if (compact.startsWith(country.dialCode)) {
      const restDigits = compact.slice(country.dialCode.length);
      if (restDigits.length === 0) return null;
      return { country, national: restDigits };
    }
  }
  return null;
}
