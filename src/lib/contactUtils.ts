export type PlatformContactType =
  | 'whatsapp'
  | 'phone'
  | 'telegram'
  | 'instagram'
  | 'facebook'
  | 'tiktok'
  | 'email'
  | 'website'
  | 'chat';

export interface PlatformContactItem {
  type: PlatformContactType | string;
  value: string;
  label?: string;
}

export const PLATFORM_CONTACT_TYPES: Array<{
  type: PlatformContactType;
  label: string;
  placeholder: string;
  dir: 'ltr' | 'rtl';
}> = [
  { type: 'whatsapp', label: 'واتساب', placeholder: '96777xxxxxxx', dir: 'ltr' },
  { type: 'phone', label: 'اتصال هاتفي', placeholder: '77xxxxxxx', dir: 'ltr' },
  { type: 'telegram', label: 'تيليجرام', placeholder: '@username', dir: 'ltr' },
  { type: 'email', label: 'بريد إلكتروني', placeholder: 'support@example.com', dir: 'ltr' },
  { type: 'instagram', label: 'إنستغرام', placeholder: '@username', dir: 'ltr' },
  { type: 'facebook', label: 'فيسبوك', placeholder: 'رابط الصفحة أو المعرف', dir: 'ltr' },
  { type: 'tiktok', label: 'تيك توك', placeholder: '@username', dir: 'ltr' },
  { type: 'website', label: 'رابط أو موقع', placeholder: 'https://example.com', dir: 'ltr' },
  { type: 'chat', label: 'محادثة داخلية', placeholder: 'admin', dir: 'ltr' },
];

export function getContactDefaultLabel(type: string): string {
  const found = PLATFORM_CONTACT_TYPES.find((t) => t.type === type);
  return found ? found.label : 'تواصل';
}

export function buildContactHref(contact: PlatformContactItem): string {
  const val = String(contact?.value || '').trim();
  switch (contact?.type) {
    case 'chat':
      return '#';
    case 'whatsapp': {
      if (/^https?:\/\//i.test(val)) return val;
      const digits = val.replace(/[^0-9]/g, '');
      return digits ? `https://wa.me/${digits}` : '#';
    }
    case 'phone':
      return val ? `tel:${val.replace(/\s+/g, '')}` : '#';
    case 'email':
      return val ? `mailto:${val}` : '#';
    case 'telegram': {
      if (/^https?:\/\//i.test(val)) return val;
      const clean = val.replace(/^@/, '').replace(/^t\.me\//i, '');
      return clean ? `https://t.me/${clean}` : '#';
    }
    case 'facebook': {
      if (/^https?:\/\//i.test(val)) return val;
      return val ? `https://facebook.com/${val.replace(/^\//, '')}` : '#';
    }
    case 'instagram': {
      if (/^https?:\/\//i.test(val)) return val;
      return val ? `https://instagram.com/${val.replace(/^@/, '')}` : '#';
    }
    case 'tiktok': {
      if (/^https?:\/\//i.test(val)) return val;
      return val ? `https://tiktok.com/@${val.replace(/^@/, '')}` : '#';
    }
    default:
      if (!val) return '#';
      return /^https?:\/\//i.test(val) ? val : `https://${val}`;
  }
}

export function sanitizeAdminContacts(contacts: unknown): PlatformContactItem[] {
  if (!Array.isArray(contacts)) return [];
  return contacts
    .map((item: any) => ({
      type: String(item?.type || 'whatsapp').trim() || 'whatsapp',
      label: String(item?.label || '').trim(),
      value: String(item?.value || item?.phone || '').trim(),
    }))
    .filter((item) => item.value.length > 0)
    .slice(0, 50);
}
