import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';

export type UsedCondition = 'like_new' | 'very_good' | 'good' | 'fair';
export type UsedProductStatus = 'active' | 'reserved' | 'sold' | 'hidden';
export type SellerRoleType = 'user' | 'store' | 'delivery' | 'admin';

export interface UsedProductItem {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerPhoto: string | null;
  sellerRole: SellerRoleType;
  title: string;
  description: string;
  category: string;
  condition: UsedCondition;
  price: number;
  negotiable: boolean;
  city: string;
  district: string;
  usageDuration: string;
  defectsNote: string;
  image: string | null;
  images: string[];
  contactPhone: string | null;
  allowDelivery: boolean;
  status: UsedProductStatus;
  viewsCount: number;
  createdAt: string;
  updatedAt: string;
}

export const USED_CATEGORIES = [
  'الهواتف والتابلت',
  'اللابتوب والكمبيوتر',
  'الإلكترونيات والأجهزة',
  'أثاث ومفروشات',
  'الأجهزة المنزلية',
  'سيارات وملحقاتها',
  'دراجات نارية وهوائية',
  'الساعات والإكسسوارات',
  'ألعاب وبلايستيشن',
  'ملابس ومقتنيات',
  'كتب وأدوات تعليمية',
  'أخرى',
];

export const USED_CONDITIONS: Array<{
  id: UsedCondition;
  label: string;
  hint: string;
}> = [
  { id: 'like_new', label: 'شبه جديد', hint: 'استخدام خفيف جداً وبحالة الوكالة' },
  { id: 'very_good', label: 'ممتاز', hint: 'نظيف تماماً ويعمل بكفاءة كاملة' },
  { id: 'good', label: 'جيد جداً', hint: 'استخدام طبيعي مع آثار بسيطة' },
  { id: 'fair', label: 'مقبول', hint: 'يعمل ولكن به ملاحظات أو خدوش واضحة' },
];

export const YEMEN_USED_CITIES = [
  'صنعاء',
  'عدن',
  'تعز',
  'حضرموت',
  'إب',
  'الحديدة',
  'ذمار',
  'مأرب',
  'عمران',
  'صعدة',
  'لحج',
  'أبين',
  'شبوة',
  'المهرة',
  'حجة',
  'البيضاء',
  'الجوف',
  'سقطرى',
];

export function getUsedConditionLabel(condition?: UsedCondition | string): string {
  const found = USED_CONDITIONS.find((c) => c.id === condition);
  return found ? found.label : 'مستعمل';
}

export function getUsedStatusLabel(status?: UsedProductStatus | string): string {
  switch (status) {
    case 'sold': return 'تم البيع';
    case 'reserved': return 'محجوز مؤقتاً';
    case 'hidden': return 'مخفي';
    default: return 'متاح للبيع';
  }
}

export function getSellerRoleLabel(role?: SellerRoleType | string): string {
  switch (role) {
    case 'store': return 'تاجر / متجر';
    case 'delivery': return 'مندوب توصيل';
    case 'admin': return 'إدارة المنصة';
    default: return 'عضو / عميل';
  }
}

export function normalizeSellerRole(role?: string | null): SellerRoleType {
  if (role === 'store' || role === 'delivery' || role === 'admin') return role;
  return 'user';
}

export const compressUsedImage = (base64Str: string, maxDim = 820, quality = 0.62): Promise<string> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      let w = img.width;
      let h = img.height;
      if (w > h && w > maxDim) {
        h *= maxDim / w;
        w = maxDim;
      } else if (h >= w && h > maxDim) {
        w *= maxDim / h;
        h = maxDim;
      }
      canvas.width = Math.max(1, Math.round(w));
      canvas.height = Math.max(1, Math.round(h));
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL('image/jpeg', quality));
    };
    img.onerror = () => reject(new Error('تعذر قراءة الصورة'));
  });

function sanitizeImages(images: unknown): string[] {
  if (!Array.isArray(images)) return [];
  const valid = images
    .filter((img): img is string => typeof img === 'string' && img.trim().length > 0 && img.length <= 450000)
    .slice(0, 4);
  return valid;
}

export interface SaveUsedProductInput {
  sellerId: string;
  sellerName: string;
  sellerPhoto?: string | null;
  sellerRole?: string | null;
  title: string;
  description?: string;
  category: string;
  condition: UsedCondition;
  price: number;
  negotiable: boolean;
  city: string;
  district?: string;
  usageDuration?: string;
  defectsNote?: string;
  images?: string[];
  contactPhone?: string | null;
  allowDelivery?: boolean;
}

export async function createUsedProduct(input: SaveUsedProductInput): Promise<string> {
  const cleanTitle = String(input.title || '').trim().slice(0, 200);
  if (!cleanTitle) {
    throw new Error('يرجى كتابة اسم المنتج المستعمل');
  }
  const cleanPrice = Math.round(Number(input.price));
  if (!Number.isFinite(cleanPrice) || cleanPrice < 0) {
    throw new Error('يرجى إدخال سعر صحيح');
  }
  if (!input.sellerId) {
    throw new Error('يرجى تسجيل الدخول لنشر المنتج');
  }

  const nowIso = new Date().toISOString();
  const cleanImages = sanitizeImages(input.images);
  const cleanSellerPhoto =
    typeof input.sellerPhoto === 'string' && input.sellerPhoto.length <= 450000
      ? input.sellerPhoto
      : null;

  const cleanPhone = String(input.contactPhone || '').trim().slice(0, 50);

  const payload = {
    sellerId: String(input.sellerId).slice(0, 128),
    sellerName: String(input.sellerName || 'عضو').trim().slice(0, 150) || 'عضو',
    sellerPhoto: cleanSellerPhoto,
    sellerRole: normalizeSellerRole(input.sellerRole),
    title: cleanTitle,
    description: String(input.description || '').trim().slice(0, 2500),
    category: String(input.category || USED_CATEGORIES[0]).trim().slice(0, 100),
    condition: input.condition || 'good',
    price: cleanPrice,
    negotiable: Boolean(input.negotiable),
    city: String(input.city || 'صنعاء').trim().slice(0, 80) || 'صنعاء',
    district: String(input.district || '').trim().slice(0, 120),
    usageDuration: String(input.usageDuration || '').trim().slice(0, 120),
    defectsNote: String(input.defectsNote || '').trim().slice(0, 600),
    image: cleanImages[0] || null,
    images: cleanImages,
    contactPhone: cleanPhone || null,
    allowDelivery: Boolean(input.allowDelivery),
    status: 'active' as UsedProductStatus,
    viewsCount: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const docRef = await addDoc(collection(db, 'usedProducts'), payload);
  return docRef.id;
}

export async function updateUsedProduct(
  itemId: string,
  input: Omit<SaveUsedProductInput, 'sellerId' | 'sellerName' | 'sellerPhoto' | 'sellerRole'>
): Promise<void> {
  const cleanTitle = String(input.title || '').trim().slice(0, 200);
  if (!cleanTitle) {
    throw new Error('يرجى كتابة اسم المنتج المستعمل');
  }
  const cleanPrice = Math.round(Number(input.price));
  if (!Number.isFinite(cleanPrice) || cleanPrice < 0) {
    throw new Error('يرجى إدخال سعر صحيح');
  }

  const cleanImages = sanitizeImages(input.images);
  const cleanPhone = String(input.contactPhone || '').trim().slice(0, 50);

  await updateDoc(doc(db, 'usedProducts', itemId), {
    title: cleanTitle,
    description: String(input.description || '').trim().slice(0, 2500),
    category: String(input.category || USED_CATEGORIES[0]).trim().slice(0, 100),
    condition: input.condition || 'good',
    price: cleanPrice,
    negotiable: Boolean(input.negotiable),
    city: String(input.city || 'صنعاء').trim().slice(0, 80) || 'صنعاء',
    district: String(input.district || '').trim().slice(0, 120),
    usageDuration: String(input.usageDuration || '').trim().slice(0, 120),
    defectsNote: String(input.defectsNote || '').trim().slice(0, 600),
    image: cleanImages[0] || null,
    images: cleanImages,
    contactPhone: cleanPhone || null,
    allowDelivery: Boolean(input.allowDelivery),
    updatedAt: new Date().toISOString(),
  });
}

export async function updateUsedProductStatus(
  itemId: string,
  status: UsedProductStatus
): Promise<void> {
  await updateDoc(doc(db, 'usedProducts', itemId), {
    status,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteUsedProduct(itemId: string): Promise<void> {
  await deleteDoc(doc(db, 'usedProducts', itemId));
}
