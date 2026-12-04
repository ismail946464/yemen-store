export const DEFAULT_STORE_NAME = 'متجر محيط';
export const DEFAULT_SHORT_NAME = 'متجر محيط';
export const DEFAULT_STORE_NAME_EN = 'Moheet Store';
export const DEFAULT_STORE_EMAIL = 'moheetstore@gmail.com';
export const DEFAULT_APP_ICON = '/assets/aistudio/______784f1814.jpeg';

export function replaceLegacyBrandText(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/اليمن ستور/g, DEFAULT_STORE_NAME)
    .replace(/يمن ستور/g, DEFAULT_STORE_NAME)
    .replace(/yemen\s*store/gi, DEFAULT_STORE_NAME_EN)
    .replace(/yemenstore@gmail\.com/gi, DEFAULT_STORE_EMAIL)
    .replace(/yemenstore/gi, 'moheetstore');
}

export function normalizeGlobalSettingsBranding(rawData: Record<string, any> | null | undefined): Record<string, any> {
  const data = rawData ? { ...rawData } : {};

  const rawName = String(data.storeName || '').trim();
  const normalizedName = rawName ? replaceLegacyBrandText(rawName) : DEFAULT_STORE_NAME;
  data.storeName = normalizedName || DEFAULT_STORE_NAME;

  const rawShort = String(data.shortName || '').trim();
  const normalizedShort = rawShort ? replaceLegacyBrandText(rawShort) : DEFAULT_STORE_NAME;
  data.shortName = normalizedShort || DEFAULT_STORE_NAME;

  if (!String(data.storeLogo || '').trim()) {
    data.storeLogo = DEFAULT_APP_ICON;
  }
  if (!String(data.siteIcon || '').trim()) {
    data.siteIcon = data.storeLogo || DEFAULT_APP_ICON;
  }

  if (typeof data.storeDescription === 'string' && data.storeDescription.trim()) {
    data.storeDescription = replaceLegacyBrandText(data.storeDescription);
  }
  if (typeof data.storeHandle === 'string' && data.storeHandle.trim()) {
    data.storeHandle = replaceLegacyBrandText(data.storeHandle);
  }
  if (typeof data.bannerMessage === 'string' && data.bannerMessage.trim()) {
    data.bannerMessage = replaceLegacyBrandText(data.bannerMessage);
  }
  if (typeof data.heroTitle === 'string' && data.heroTitle.trim()) {
    data.heroTitle = replaceLegacyBrandText(data.heroTitle);
  }
  if (typeof data.heroSubtitle === 'string' && data.heroSubtitle.trim()) {
    data.heroSubtitle = replaceLegacyBrandText(data.heroSubtitle);
  }
  if (typeof data.otpSenderName === 'string' && data.otpSenderName.trim()) {
    data.otpSenderName = replaceLegacyBrandText(data.otpSenderName);
  }
  if (typeof data.otpSenderEmail === 'string' && data.otpSenderEmail.trim()) {
    data.otpSenderEmail = replaceLegacyBrandText(data.otpSenderEmail);
  }

  return data;
}
