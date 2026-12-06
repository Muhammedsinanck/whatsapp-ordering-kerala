export function isAdminEmail(email = '') {
  const normalized = email.trim().toLowerCase();
  return normalized === 'ckmuhammedsinan@gmail.com' || normalized === 'hashimck7@gmail.com';
}

/** Store Assistant & Voice Co-Pilot is open to all signed-in sellers so real customers can onboard by voice. */
export function canAccessStoreAssistant(email = ''): boolean {
  return Boolean(email.trim());
}
