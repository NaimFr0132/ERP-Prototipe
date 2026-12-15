// The lookup page shows contact details only partly, in case someone else opens the order link.
export function maskEmail(email) {
  const [user, domain] = String(email).split('@');
  if (!domain) return '';
  return `${user.slice(0, 2)}${'*'.repeat(Math.max(1, user.length - 2))}@${domain}`;
}
export const maskPhone = (phone) => `${'*'.repeat(Math.max(0, phone.length - 4))}${phone.slice(-4)}`;
