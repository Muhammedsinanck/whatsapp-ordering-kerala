export function isAdminEmail(email = '') {
  const normalized = email.trim().toLowerCase();
  return normalized === 'ckmuhammedsinan@gmail.com' || normalized === 'hashimck7@gmail.com';
}

/** Store Assistant is allowlisted strictly to Sinan and Hashim for now; hidden for everyone else. */
export function canAccessStoreAssistant(email = ''): boolean {
  return isAdminEmail(email);
}
