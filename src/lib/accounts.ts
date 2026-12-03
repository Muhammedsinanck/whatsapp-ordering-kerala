export function isAdminEmail(email = '') {
  const normalized = email.trim().toLowerCase();
  return normalized === 'ckmuhammedsinan@gmail.com' || normalized === 'hashimck7@gmail.com';
}

/** Store Assistant (Asha) & AI generation are restricted to approved admin emails for now. */
export function canAccessStoreAssistant(email = ''): boolean {
  return isAdminEmail(email);
}
