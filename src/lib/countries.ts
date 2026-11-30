export interface CountryConfig {
  code: string;
  name: string;
  flag: string;
  callingCode: string;
  currency: string;
  symbol: string;
}

export const COUNTRIES: CountryConfig[] = [
  { code: 'IN', name: 'India', flag: '🇮🇳', callingCode: '+91', currency: 'INR', symbol: '₹' },
  { code: 'AE', name: 'United Arab Emirates', flag: '🇦🇪', callingCode: '+971', currency: 'AED', symbol: 'AED' },
  { code: 'SA', name: 'Saudi Arabia', flag: '🇸🇦', callingCode: '+966', currency: 'SAR', symbol: 'SAR' },
  { code: 'OM', name: 'Oman', flag: '🇴🇲', callingCode: '+968', currency: 'OMR', symbol: 'OMR' },
  { code: 'QA', name: 'Qatar', flag: '🇶🇦', callingCode: '+974', currency: 'QAR', symbol: 'QAR' },
  { code: 'KW', name: 'Kuwait', flag: '🇰🇼', callingCode: '+965', currency: 'KWD', symbol: 'KWD' },
  { code: 'BH', name: 'Bahrain', flag: '🇧🇭', callingCode: '+973', currency: 'BHD', symbol: 'BHD' },
  { code: 'US', name: 'United States', flag: '🇺🇸', callingCode: '+1', currency: 'USD', symbol: '$' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧', callingCode: '+44', currency: 'GBP', symbol: '£' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦', callingCode: '+1', currency: 'CAD', symbol: '$' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺', callingCode: '+61', currency: 'AUD', symbol: '$' },
  { code: 'SG', name: 'Singapore', flag: '🇸🇬', callingCode: '+65', currency: 'SGD', symbol: '$' },
  { code: 'MY', name: 'Malaysia', flag: '🇲🇾', callingCode: '+60', currency: 'MYR', symbol: 'RM' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪', callingCode: '+49', currency: 'EUR', symbol: '€' },
  { code: 'FR', name: 'France', flag: '🇫🇷', callingCode: '+33', currency: 'EUR', symbol: '€' },
  { code: 'IT', name: 'Italy', flag: '🇮🇹', callingCode: '+39', currency: 'EUR', symbol: '€' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸', callingCode: '+34', currency: 'EUR', symbol: '€' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱', callingCode: '+31', currency: 'EUR', symbol: '€' },
  { code: 'CH', name: 'Switzerland', flag: '🇨🇭', callingCode: '+41', currency: 'CHF', symbol: 'CHF' },
  { code: 'ID', name: 'Indonesia', flag: '🇮🇩', callingCode: '+62', currency: 'IDR', symbol: 'Rp' },
  { code: 'PH', name: 'Philippines', flag: '🇵🇭', callingCode: '+63', currency: 'PHP', symbol: '₱' },
  { code: 'TH', name: 'Thailand', flag: '🇹🇭', callingCode: '+66', currency: 'THB', symbol: '฿' },
  { code: 'ZA', name: 'South Africa', flag: '🇿🇦', callingCode: '+27', currency: 'ZAR', symbol: 'R' },
  { code: 'NG', name: 'Nigeria', flag: '🇳🇬', callingCode: '+234', currency: 'NGN', symbol: '₦' },
  { code: 'KE', name: 'Kenya', flag: '🇰🇪', callingCode: '+254', currency: 'KES', symbol: 'KSh' },
  { code: 'PK', name: 'Pakistan', flag: '🇵🇰', callingCode: '+92', currency: 'PKR', symbol: '₨' },
  { code: 'BD', name: 'Bangladesh', flag: '🇧🇩', callingCode: '+880', currency: 'BDT', symbol: '৳' },
  { code: 'LK', name: 'Sri Lanka', flag: '🇱🇰', callingCode: '+94', currency: 'LKR', symbol: 'Rs' },
  { code: 'NP', name: 'Nepal', flag: '🇳🇵', callingCode: '+977', currency: 'NPR', symbol: 'Rs' },
  { code: 'NZ', name: 'New Zealand', flag: '🇳🇿', callingCode: '+64', currency: 'NZD', symbol: '$' },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪', callingCode: '+353', currency: 'EUR', symbol: '€' },
  { code: 'EG', name: 'Egypt', flag: '🇪🇬', callingCode: '+20', currency: 'EGP', symbol: 'EGP' },
  { code: 'TR', name: 'Turkey', flag: '🇹🇷', callingCode: '+90', currency: 'TRY', symbol: '₺' }
];

export const COUNTRY_CURRENCY_MAP: Record<string, string> = Object.fromEntries(
  COUNTRIES.map((c) => [c.code, c.currency])
);

export function getCurrencyForCountry(countryCode: string): string {
  if (!countryCode) return 'INR';
  return COUNTRY_CURRENCY_MAP[countryCode.toUpperCase()] || 'INR';
}

export function getCountryByCallingCode(callingCode: string): CountryConfig | undefined {
  const clean = callingCode.startsWith('+') ? callingCode : `+${callingCode}`;
  return COUNTRIES.find((c) => c.callingCode === clean);
}

export function getCallingCodeForCountry(countryCode: string): string {
  const found = COUNTRIES.find((c) => c.code.toUpperCase() === countryCode.toUpperCase());
  return found ? found.callingCode : '+91';
}

export function splitPhoneNumber(fullNumber: string, fallbackCode = '+91'): { callingCode: string; nationalNumber: string } {
  if (!fullNumber) return { callingCode: fallbackCode, nationalNumber: '' };
  const cleaned = fullNumber.trim().replace(/^[+]/, '');

  const sorted = [...COUNTRIES].sort((a, b) => b.callingCode.length - a.callingCode.length);
  for (const c of sorted) {
    const prefix = c.callingCode.replace('+', '');
    if (cleaned.startsWith(prefix)) {
      return {
        callingCode: c.callingCode,
        nationalNumber: cleaned.slice(prefix.length).trim()
      };
    }
  }

  return { callingCode: fallbackCode, nationalNumber: cleaned };
}
