const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type LoginIdentifier = { type: 'email'; value: string } | { type: 'phone'; value: string };

/**
 * The login box takes an email or a mobile number. Phones are stored as 10 digits, so
 * "+91 98765 43210", "09876543210" and "9876543210" all become "9876543210".
 */
export const parseLoginIdentifier = (raw: unknown): LoginIdentifier | null => {
  if (typeof raw !== 'string') return null;
  const text = raw.trim();
  if (!text) return null;
  if (text.includes('@')) {
    const email = text.toLowerCase();
    return EMAIL_RE.test(email) ? { type: 'email', value: email } : null;
  }
  if (!/^[+\d\s()-]+$/.test(text)) return null;
  let digits = text.replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^\d{10}$/.test(digits) ? { type: 'phone', value: digits } : null;
};
