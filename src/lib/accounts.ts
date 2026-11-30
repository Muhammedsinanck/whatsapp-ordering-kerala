export function isAdminEmail(email = '') {
  const normalized = email.trim().toLowerCase();
  return normalized === 'ckmuhammedsinan@gmail.com' || normalized === 'hashimck7@gmail.com';
}
