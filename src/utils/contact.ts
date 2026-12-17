export const DEFAULT_CONTACT_PHONE = '9088473153';
export const DEFAULT_WHATSAPP_NUMBER = '9088473153';
export const DEFAULT_WHATSAPP_COUNTRY_CODE = '91';
export const DEFAULT_WHATSAPP_MESSAGE =
  'Hi RAM, I explored your software portfolio and would like to discuss a project enquiry.';

/**
 * Strips all whitespace, dashes, brackets, plus signs, and non-numeric characters.
 */
export function extractDigits(value: string | undefined | null): string {
  if (!value || typeof value !== 'string') return '';
  return value.replace(/\D+/g, '');
}

/**
 * Normalizes a country calling code to pure digits (defaults to "91").
 */
export function normalizeCountryCode(countryCode: string | undefined | null): string {
  const digits = extractDigits(countryCode);
  if (!digits) return DEFAULT_WHATSAPP_COUNTRY_CODE;
  return digits.slice(0, 4);
}

/**
 * Validates that a phone number contains 7 to 15 digits after stripping formatting.
 */
export function isValidPhoneNumber(value: string | undefined | null): boolean {
  const digits = extractDigits(value);
  return digits.length >= 7 && digits.length <= 15;
}

/**
 * Normalizes any phone / WhatsApp input into pure international digits with no spaces, +, or punctuation.
 * Example: "9088473153" with countryCode "91" -> "919088473153"
 * Example: "+91 90884-73153" with countryCode "91" -> "919088473153"
 */
export function normalizeWhatsAppDigits(
  rawNumber: string | undefined | null,
  countryCode: string | undefined | null = DEFAULT_WHATSAPP_COUNTRY_CODE,
): string {
  const cc = normalizeCountryCode(countryCode);
  let digits = extractDigits(rawNumber);

  // Strip a single leading trunk 0 from local 11-digit numbers (e.g. 09088473153 -> 9088473153)
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  // Strip international 00 prefix if entered (e.g. 00919088473153 -> 919088473153)
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  if (!digits) {
    return `${cc}${DEFAULT_WHATSAPP_NUMBER}`;
  }

  // If 10-digit local number, prepend selected country code
  if (digits.length === 10) {
    return `${cc}${digits}`;
  }

  // If already includes country code or full international format (11-15 digits), keep clean digits
  if (digits.startsWith(cc) && digits.length >= cc.length + 7) {
    return digits;
  }

  if (digits.length > 10) {
    return digits;
  }

  return `${cc}${digits}`;
}

/**
 * Formats a clickable tel: href. Adds +<countryCode> when a 10-digit local number is stored.
 */
export function buildTelHref(
  rawPhone: string | undefined | null,
  countryCode: string | undefined | null = DEFAULT_WHATSAPP_COUNTRY_CODE,
): string {
  const trimmed = (rawPhone || '').trim();
  const digits = extractDigits(trimmed || DEFAULT_CONTACT_PHONE);
  if (!digits) return `tel:+${DEFAULT_WHATSAPP_COUNTRY_CODE}${DEFAULT_CONTACT_PHONE}`;

  if (trimmed.startsWith('+')) {
    return `tel:+${digits}`;
  }
  if (digits.length === 10) {
    return `tel:+${normalizeCountryCode(countryCode)}${digits}`;
  }
  return `tel:+${digits}`;
}

/**
 * Formats a clean human-readable display label for the phone number without modifying stored digits.
 */
export function formatDisplayPhone(rawPhone: string | undefined | null): string {
  const clean = (rawPhone || '').trim();
  return clean || DEFAULT_CONTACT_PHONE;
}

/**
 * Builds an official https://wa.me/<digits>?text=... URL compatible with WhatsApp Mobile and WhatsApp Web.
 */
export function buildWhatsAppUrl(
  rawNumber: string | undefined | null,
  countryCode: string | undefined | null = DEFAULT_WHATSAPP_COUNTRY_CODE,
  message?: string | null,
): string {
  const normalized = normalizeWhatsAppDigits(rawNumber, countryCode);
  const text = (message || '').trim();
  if (!text) {
    return `https://wa.me/${normalized}`;
  }
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}
