import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  MapPin,
  MessageCircle,
  Phone,
  X,
  Image as ImageIcon,
  Trash2,
  Edit,
  CheckCircle2,
  Clock,
  Tag,
  Truck,
  ShieldCheck,
  Repeat,
  ChevronLeft,
  ChevronRight,
  Eye,
  Lock,
  Upload,
} from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import { useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { db } from '../firebase';
import { useAppContext } from '../AppContext';
import {
  USED_CATEGORIES,
  USED_CONDITIONS,
  UsedCondition,
  UsedProductItem,
  UsedProductStatus,
  YEMEN_USED_CITIES,
  compressUsedImage,
  createUsedProduct,
  deleteUsedProduct,
  getSellerRoleLabel,
  getUsedConditionLabel,
  getUsedStatusLabel,
  updateUsedProduct,
  updateUsedProductStatus,
} from '../lib/usedProducts';
import { formatArabicDate, formatArabicTime } from '../lib/deviceSafe';
import { normalizeArabic } from '../services/storeAiEngine';

export default function UsedMarketplace() {
  const { user, userData, isAdmin, getThemeClasses, openLoginModal } = useAppContext();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const currentUid = user?.uid || userData?.uid || '';
  const currentName = userData?.name || user?.displayName || 'عضو';
  const currentPhoto = userData?.photoURL || user?.photoURL || null;
  const currentRole = userData?.role || 'user';

  const [items, setItems] = useState<UsedProductItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'browse' | 'mine'>('browse');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [conditionFilter, setConditionFilter] = useState<'all' | UsedCondition>('all');
  const [negotiableOnly, setNegotiableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'newest' | 'price-asc' | 'price-desc'>('newest');

  // Detail modal state (synced with ?id=)
  const [selectedId, setSelectedId] = useState<string | null>(() => searchParams.get('id'));
  const [galleryIndex, setGalleryIndex] = useState(0);
  const [revealedPhoneForId, setRevealedPhoneForId] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  // Create / Edit modal state
  const [showFormModal, setShowFormModal] = useState(false);
  const [editingItem, setEditingItem] = useState<UsedProductItem | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formCategory, setFormCategory] = useState(USED_CATEGORIES[0]);
  const [formCondition, setFormCondition] = useState<UsedCondition>('very_good');
  const [formPrice, setFormPrice] = useState('');
  const [formNegotiable, setFormNegotiable] = useState(true);
  const [formCity, setFormCity] = useState('صنعاء');
  const [formDistrict, setFormDistrict] = useState('');
  const [formUsageDuration, setFormUsageDuration] = useState('');
  const [formDefectsNote, setFormDefectsNote] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formContactPhone, setFormContactPhone] = useState('');
  const [formAllowDelivery, setFormAllowDelivery] = useState(false);
  const [formImages, setFormImages] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Real-time usedProducts listener (capped cleanly at 100 latest items)
  useEffect(() => {
    const q = query(collection(db, 'usedProducts'), orderBy('createdAt', 'desc'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() })) as UsedProductItem[];
        setItems(list);
        setLoading(false);
      },
      (err) => {
        console.warn('UsedMarketplace listener notice:', err.message);
        setLoading(false);
      }
    );
    return () => unsub();
  }, []);

  useEffect(() => {
    const paramId = searchParams.get('id');
    if (paramId && paramId !== selectedId) {
      setSelectedId(paramId);
      setGalleryIndex(0);
    }
  }, [searchParams]);

  // Auto-open publish modal if ?sell=1 is present
  useEffect(() => {
    if (searchParams.get('sell') === '1') {
      if (currentUid) {
        openCreateForm();
        const next = new URLSearchParams(searchParams);
        next.delete('sell');
        setSearchParams(next, { replace: true });
      }
    }
  }, [searchParams, currentUid]);

  const selectedItem = useMemo(
    () => items.find((it) => it.id === selectedId) || null,
    [items, selectedId]
  );

  const openDetailModal = (id: string) => {
    setSelectedId(id);
    setGalleryIndex(0);
    setRevealedPhoneForId(null);
    const next = new URLSearchParams(searchParams);
    next.set('id', id);
    setSearchParams(next, { replace: true });
  };

  const closeDetailModal = () => {
    setSelectedId(null);
    setRevealedPhoneForId(null);
    const next = new URLSearchParams(searchParams);
    next.delete('id');
    setSearchParams(next, { replace: true });
  };

  const resetForm = () => {
    setEditingItem(null);
    setFormTitle('');
    setFormCategory(USED_CATEGORIES[0]);
    setFormCondition('very_good');
    setFormPrice('');
    setFormNegotiable(true);
    setFormCity('صنعاء');
    setFormDistrict('');
    setFormUsageDuration('');
    setFormDefectsNote('');
    setFormDescription('');
    setFormContactPhone('');
    setFormAllowDelivery(false);
    setFormImages([]);
  };

  const openCreateForm = () => {
    if (!currentUid) {
      toast.error('يرجى تسجيل الدخول أولاً لعرض منتجك المستعمل');
      openLoginModal();
      return;
    }
    resetForm();
    setShowFormModal(true);
  };

  const openEditForm = (item: UsedProductItem) => {
    setEditingItem(item);
    setFormTitle(item.title || '');
    setFormCategory(item.category || USED_CATEGORIES[0]);
    setFormCondition(item.condition || 'good');
    setFormPrice(String(item.price ?? ''));
    setFormNegotiable(Boolean(item.negotiable));
    setFormCity(item.city || 'صنعاء');
    setFormDistrict(item.district || '');
    setFormUsageDuration(item.usageDuration || '');
    setFormDefectsNote(item.defectsNote || '');
    setFormDescription(item.description || '');
    setFormContactPhone(item.contactPhone || '');
    setFormAllowDelivery(Boolean(item.allowDelivery));
    setFormImages(Array.isArray(item.images) && item.images.length > 0 ? item.images : item.image ? [item.image] : []);
    setShowFormModal(true);
  };

  const handleImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files: File[] = e.target.files ? Array.from(e.target.files) : [];
    if (files.length === 0) return;

    const remainingSlots = 4 - formImages.length;
    if (remainingSlots <= 0) {
      toast.error('الحد الأقصى 4 صور للمنتج الواحد');
      return;
    }

    const picked = files.slice(0, remainingSlots);
    const compressedList: string[] = [];

    for (const file of picked) {
      if (file.size > 6 * 1024 * 1024) {
        toast.error(`الصورة «${file.name}» أكبر من 6 ميجابايت`);
        continue;
      }
      try {
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('read error'));
          reader.readAsDataURL(file);
        });
        const compressed = await compressUsedImage(base64, 820, 0.6);
        compressedList.push(compressed);
      } catch {
        toast.error('تعذر معالجة إحدى الصور');
      }
    }

    if (compressedList.length > 0) {
      setFormImages((prev) => [...prev, ...compressedList].slice(0, 4));
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSaveListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUid) {
      openLoginModal();
      return;
    }
    const priceNum = Number(formPrice);
    if (!formTitle.trim()) {
      toast.error('يرجى كتابة اسم المنتج المستعمل');
      return;
    }
    if (!Number.isFinite(priceNum) || priceNum < 0) {
      toast.error('يرجى إدخال سعر صحيح');
      return;
    }

    setIsSaving(true);
    try {
      if (editingItem) {
        await updateUsedProduct(editingItem.id, {
          title: formTitle,
          category: formCategory,
          condition: formCondition,
          price: priceNum,
          negotiable: formNegotiable,
          city: formCity,
          district: formDistrict,
          usageDuration: formUsageDuration,
          defectsNote: formDefectsNote,
          description: formDescription,
          contactPhone: formContactPhone || null,
          allowDelivery: formAllowDelivery,
          images: formImages,
        });
        toast.success('تم تحديث إعلان المنتج المستعمل');
      } else {
        const newId = await createUsedProduct({
          sellerId: currentUid,
          sellerName: currentName,
          sellerPhoto: currentPhoto,
          sellerRole: currentRole,
          title: formTitle,
          category: formCategory,
          condition: formCondition,
          price: priceNum,
          negotiable: formNegotiable,
          city: formCity,
          district: formDistrict,
          usageDuration: formUsageDuration,
          defectsNote: formDefectsNote,
          description: formDescription,
          contactPhone: formContactPhone || null,
          allowDelivery: formAllowDelivery,
          images: formImages,
        });
        toast.success('تم نشر منتجك المستعمل في القسم بنجاح');
        setActiveTab('browse');
        openDetailModal(newId);
      }
      setShowFormModal(false);
      resetForm();
    } catch (err: any) {
      toast.error(err?.message || 'تعذر حفظ الإعلان');
    } finally {
      setIsSaving(false);
    }
  };

  const handleStatusChange = async (item: UsedProductItem, nextStatus: UsedProductStatus) => {
    setUpdatingStatusId(item.id);
    try {
      await updateUsedProductStatus(item.id, nextStatus);
      toast.success(
        nextStatus === 'sold'
          ? 'تم تحديث الحالة إلى «تم البيع»'
          : nextStatus === 'reserved'
            ? 'تم تحديد المنتج كـ «محجوز مؤقتاً»'
            : nextStatus === 'hidden'
              ? 'تم إخفاء الإعلان'
              : 'تم إعادة تنشيط الإعلان للبيع'
      );
    } catch {
      toast.error('تعذر تحديث حالة الإعلان');
    } finally {
      setUpdatingStatusId(null);
    }
  };

  const handleDeleteListing = async (item: UsedProductItem) => {
    try {
      await deleteUsedProduct(item.id);
      toast.success('تم حذف الإعلان بنجاح');
      if (selectedId === item.id) {
        closeDetailModal();
      }
    } catch {
      toast.error('تعذر حذف الإعلان');
    }
  };

  const myListingsCount = useMemo(
    () => (currentUid ? items.filter((it) => it.sellerId === currentUid).length : 0),
    [items, currentUid]
  );

  const filteredItems = useMemo(() => {
    const q = normalizeArabic(searchTerm);
    const list = items.filter((it) => {
      if (activeTab === 'mine') {
        if (!currentUid || it.sellerId !== currentUid) return false;
      } else {
        if (it.status === 'hidden') return false;
      }
      if (categoryFilter !== 'all' && it.category !== categoryFilter) return false;
      if (cityFilter !== 'all' && it.city !== cityFilter) return false;
      if (conditionFilter !== 'all' && it.condition !== conditionFilter) return false;
      if (negotiableOnly && !it.negotiable) return false;
      if (q) {
        const hay = normalizeArabic(
          `${it.title || ''} ${it.category || ''} ${it.city || ''} ${it.district || ''} ${it.sellerName || ''} ${it.description || ''}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    }
    return list;
  }, [items, activeTab, currentUid, categoryFilter, cityFilter, conditionFilter, negotiableOnly, searchTerm, sortBy]);

  const handleChatWithSeller = (item: UsedProductItem) => {
    if (!currentUid) {
      toast.error('يرجى تسجيل الدخول لمراسلة البائع');
      openLoginModal();
      return;
    }
    if (item.sellerId === currentUid) {
      toast('هذا إعلانك الشخصي');
      return;
    }
    navigate(`/contact?to=${item.sellerId}`);
  };

  return (
    <div className="space-y-6" dir="rtl">
      {/* Editorial Header */}
      <header className="p-5 sm:p-7 rounded-xl border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 text-xs font-bold text-emerald-700 dark:text-emerald-400">
            <Repeat className="w-4 h-4" />
            <span>متاح لجميع الرتب والحسابات — بيع وشراء مباشر</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#111214] dark:text-[#F4F4F2]">
            قسم المستعمل
          </h1>
          <p className="text-xs sm:text-sm text-[#5C5B57] dark:text-zinc-400 max-w-2xl">
            اعرض منتجاتك أو مقتنياتك المستعملة للبيع بسهولة، أو تصفح عروض الأعضاء والمتاجر بأسعار مناسبة مع محادثة مباشرة وموثوقة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openCreateForm}
            className={`min-h-[44px] px-5 py-2.5 rounded-lg font-bold text-xs sm:text-sm flex items-center gap-2 transition ${getThemeClasses('bg')} ${getThemeClasses('hover')}`}
          >
            <Plus className="w-4 h-4" />
            <span>اعرض منتجاً مستعملاً للبيع</span>
          </button>
        </div>
      </header>

      {/* Tabs & Filters Toolbar */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[#E5E2DA] dark:border-[#232730]">
          {/* Browse / My Listings Segmented Tabs */}
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#FAF9F6] dark:bg-[#101216] border border-[#E5E2DA] dark:border-[#232730] self-start">
            <button
              type="button"
              onClick={() => setActiveTab('browse')}
              className={`min-h-[38px] px-4 py-1.5 rounded-md text-xs font-bold transition ${
                activeTab === 'browse'
                  ? 'bg-white dark:bg-[#131519] text-[#111214] dark:text-[#F4F4F2] shadow-xs border border-[#E5E2DA]/80 dark:border-[#232730]'
                  : 'text-[#5C5B57] dark:text-zinc-400 hover:text-[#111214] dark:hover:text-white'
              }`}
            >
              تصفح المستعمل ({items.filter((i) => i.status !== 'hidden').length})
            </button>
            <button
              type="button"
              onClick={() => {
                if (!currentUid) {
                  openLoginModal();
                  return;
                }
                setActiveTab('mine');
              }}
              className={`min-h-[38px] px-4 py-1.5 rounded-md text-xs font-bold transition ${
                activeTab === 'mine'
                  ? 'bg-white dark:bg-[#131519] text-[#111214] dark:text-[#F4F4F2] shadow-xs border border-[#E5E2DA]/80 dark:border-[#232730]'
                  : 'text-[#5C5B57] dark:text-zinc-400 hover:text-[#111214] dark:hover:text-white'
              }`}
            >
              إعلاناتي ({myListingsCount})
            </button>
          </div>

          {/* Search + Sort */}
          <div className="flex flex-wrap items-center gap-2 flex-1 md:max-w-xl">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-[#5C5B57] dark:text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="ابحث في المستعمل (ايفون، لابتوب، أثاث، مدينة...)"
                className="w-full min-h-[40px] pr-9 pl-8 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-xs font-medium text-[#111214] dark:text-[#F4F4F2] outline-none focus:border-[#111214] dark:focus:border-zinc-400"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  aria-label="مسح البحث"
                  className="absolute left-2 top-1/2 -translate-y-1/2 text-[#5C5B57] hover:text-[#111214] dark:hover:text-white p-1"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              aria-label="ترتيب المستعمل"
              className="min-h-[40px] px-3 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] outline-none cursor-pointer"
            >
              <option value="newest">الأحدث</option>
              <option value="price-asc">الأقل سعراً</option>
              <option value="price-desc">الأعلى سعراً</option>
            </select>
          </div>
        </div>

        {/* Category / City / Condition Filter Row */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="القسم"
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] outline-none cursor-pointer"
          >
            <option value="all">جميع الأقسام</option>
            {USED_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label="المدينة"
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] outline-none cursor-pointer"
          >
            <option value="all">كل المدن</option>
            {YEMEN_USED_CITIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={conditionFilter}
            onChange={(e) => setConditionFilter(e.target.value as any)}
            aria-label="حالة المنتج"
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] outline-none cursor-pointer"
          >
            <option value="all">كل الحالات</option>
            {USED_CONDITIONS.map((cond) => (
              <option key={cond.id} value={cond.id}>{cond.label}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setNegotiableOnly((v) => !v)}
            className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-bold transition ${
              negotiableOnly
                ? `${getThemeClasses('bg')} border-transparent`
                : 'bg-white dark:bg-[#131519] border-[#E5E2DA] dark:border-[#232730] text-[#5C5B57] dark:text-zinc-300 hover:text-[#111214] dark:hover:text-white'
            }`}
          >
            قابل للتفاوض فقط
          </button>

          {(categoryFilter !== 'all' || cityFilter !== 'all' || conditionFilter !== 'all' || negotiableOnly || searchTerm.trim() !== '') && (
            <button
              type="button"
              onClick={() => {
                setCategoryFilter('all');
                setCityFilter('all');
                setConditionFilter('all');
                setNegotiableOnly(false);
                setSearchTerm('');
              }}
              className="text-xs font-bold text-rose-600 dark:text-rose-400 hover:underline px-2"
            >
              مسح الفلاتر
            </button>
          )}
        </div>
      </section>

      {/* Listings Grid */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="rounded-xl border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] p-3 space-y-3 animate-pulse">
              <div className="aspect-[4/4] rounded-lg bg-[#EFEDE6] dark:bg-[#1C1F26]" />
              <div className="h-3.5 w-3/4 rounded bg-[#EFEDE6] dark:bg-[#1C1F26]" />
              <div className="h-4 w-1/2 rounded bg-[#EFEDE6] dark:bg-[#1C1F26]" />
            </div>
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="text-center py-16 rounded-xl border border-dashed border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] p-8 space-y-4">
          <Repeat className="w-9 h-9 mx-auto text-[#5C5B57] dark:text-zinc-500 opacity-50" />
          <div className="space-y-1">
            <p className="text-sm sm:text-base font-bold text-[#111214] dark:text-[#F4F4F2]">
              {activeTab === 'mine' ? 'لم تنشر أي إعلان مستعمل بعد' : 'لا توجد منتجات مستعملة مطابقة حالياً'}
            </p>
            <p className="text-xs text-[#5C5B57] dark:text-zinc-400">
              كن أول من يعرض منتجاً مستعملاً للبيع في هذه الفئة بخطوات بسيطة.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreateForm}
            className={`min-h-[42px] px-5 py-2 rounded-lg font-bold text-xs inline-flex items-center gap-2 transition ${getThemeClasses('bg')} ${getThemeClasses('hover')}`}
          >
            <Plus className="w-4 h-4" />
            <span>إضافة منتج مستعمل الآن</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-4 gap-y-7 sm:gap-x-6 sm:gap-y-9">
          {filteredItems.map((item) => {
            const thumb = item.image || item.images?.[0] || '';
            const isOwner = Boolean(currentUid && item.sellerId === currentUid);
            const isSold = item.status === 'sold';
            const isReserved = item.status === 'reserved';

            return (
              <article
                key={item.id}
                onClick={() => openDetailModal(item.id)}
                className="group flex flex-col cursor-pointer"
              >
                <div className="relative aspect-[4/4] rounded-xl overflow-hidden bg-[#EFEDE6] dark:bg-[#1C1F26] border border-[#E5E2DA] dark:border-[#232730] group-hover:border-[#111214]/30 dark:group-hover:border-zinc-500 transition-colors mb-3">
                  {thumb ? (
                    <img
                      src={thumb}
                      alt={item.title}
                      loading="lazy"
                      decoding="async"
                      className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${isSold ? 'opacity-60 grayscale-[35%]' : ''}`}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[#5C5B57] dark:text-zinc-500">
                      <ImageIcon className="w-8 h-8 opacity-45" />
                    </div>
                  )}

                  {isSold && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                      <span className="bg-[#111214] text-white text-xs font-bold px-3 py-1 rounded-md">
                        تم البيع
                      </span>
                    </div>
                  )}
                  {!isSold && isReserved && (
                    <span className="absolute top-2.5 right-2.5 bg-amber-600 text-white text-[10px] font-bold px-2 py-0.5 rounded-md">
                      محجوز مؤقتاً
                    </span>
                  )}
                  {item.images?.length > 1 && (
                    <span className="absolute bottom-2.5 left-2.5 bg-black/65 text-white text-[10px] font-bold px-2 py-0.5 rounded-md tabular-nums">
                      {item.images.length} صور
                    </span>
                  )}
                </div>

                <div className="flex-1 flex flex-col justify-between gap-1.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5C5B57] dark:text-zinc-400">
                      <span className="font-bold text-emerald-700 dark:text-emerald-400">
                        {getUsedConditionLabel(item.condition)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.city}</span>
                      {item.allowDelivery && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>توصيل متاح</span>
                        </>
                      )}
                    </div>

                    <h3 className="font-bold text-xs sm:text-sm text-[#111214] dark:text-[#F4F4F2] line-clamp-2 leading-snug">
                      {item.title}
                    </h3>

                    <p className="text-[11px] text-[#5C5B57] dark:text-zinc-400 truncate">
                      {item.sellerName} · {getSellerRoleLabel(item.sellerRole)}
                    </p>
                  </div>

                  <div className="pt-1 flex items-center justify-between gap-2">
                    <div className="flex items-baseline gap-1.5 flex-wrap">
                      <span className={`text-sm sm:text-base font-extrabold tabular-nums ${getThemeClasses('price')}`}>
                        {Number(item.price || 0).toLocaleString()} <span className="text-[11px] font-medium text-[#5C5B57] dark:text-zinc-400">ر.ي</span>
                      </span>
                      {item.negotiable && (
                        <span className="text-[10px] font-bold text-[#5C5B57] dark:text-zinc-400">
                          (قابل للتفاوض)
                        </span>
                      )}
                    </div>

                    {isOwner && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditForm(item);
                        }}
                        aria-label="تعديل الإعلان"
                        className="w-8 h-8 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] flex items-center justify-center text-[#111214] dark:text-[#F4F4F2] shrink-0"
                      >
                        <Edit className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      {selectedItem && (
        <div
          className="fixed inset-0 z-[180] bg-black/65 flex items-center justify-center p-3 sm:p-4"
          dir="rtl"
          onClick={closeDetailModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-[#131519] border border-[#E5E2DA] dark:border-[#232730] shadow-2xl"
          >
            {/* Header */}
            <div className="sticky top-0 z-10 px-5 py-3.5 bg-[#FAF9F6] dark:bg-[#101216] border-b border-[#E5E2DA] dark:border-[#232730] flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-[#5C5B57] dark:text-zinc-400 block">
                  {selectedItem.category} · {getUsedStatusLabel(selectedItem.status)}
                </span>
                <h2 className="font-display text-base sm:text-lg font-bold text-[#111214] dark:text-[#F4F4F2] truncate">
                  {selectedItem.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeDetailModal}
                aria-label="إغلاق"
                className="w-10 h-10 rounded-lg flex items-center justify-center text-[#5C5B57] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Image Gallery */}
              {(() => {
                const imgs = Array.isArray(selectedItem.images) && selectedItem.images.length > 0
                  ? selectedItem.images
                  : selectedItem.image ? [selectedItem.image] : [];
                const activeImg = imgs[galleryIndex] || imgs[0] || '';
                if (!activeImg) return null;
                return (
                  <div className="space-y-2.5">
                    <div className="relative aspect-[16/10] rounded-xl overflow-hidden bg-[#EFEDE6] dark:bg-[#1C1F26] border border-[#E5E2DA] dark:border-[#232730]">
                      <img src={activeImg} alt={selectedItem.title} className="w-full h-full object-contain" />
                      {imgs.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() => setGalleryIndex((i) => (i - 1 + imgs.length) % imgs.length)}
                            aria-label="الصورة السابقة"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg bg-black/55 text-white flex items-center justify-center hover:bg-black/75"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setGalleryIndex((i) => (i + 1) % imgs.length)}
                            aria-label="الصورة التالية"
                            className="absolute left-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-lg bg-black/55 text-white flex items-center justify-center hover:bg-black/75"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                    {imgs.length > 1 && (
                      <div className="flex gap-2 overflow-x-auto pb-1">
                        {imgs.map((img, i) => (
                          <button
                            key={i}
                            type="button"
                            onClick={() => setGalleryIndex(i)}
                            className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 ${
                              i === galleryIndex ? getThemeClasses('border') : 'border-transparent opacity-70'
                            }`}
                          >
                            <img src={img} alt="" className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Price + Key Attributes */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5E2DA] dark:border-[#232730]">
                <div className="space-y-1">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className={`text-2xl font-extrabold tabular-nums ${getThemeClasses('price')}`}>
                      {Number(selectedItem.price || 0).toLocaleString()} ر.ي
                    </span>
                    <span className="text-xs font-bold text-[#5C5B57] dark:text-zinc-400">
                      {selectedItem.negotiable ? '· السعر قابل للتفاوض' : '· سعر نهائي'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#5C5B57] dark:text-zinc-400">
                    <span className="font-bold text-emerald-700 dark:text-emerald-400">
                      الحالة: {getUsedConditionLabel(selectedItem.condition)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{selectedItem.city}{selectedItem.district ? ` - ${selectedItem.district}` : ''}</span>
                    </span>
                    {selectedItem.usageDuration && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          <span>مدة الاستخدام: {selectedItem.usageDuration}</span>
                        </span>
                      </>
                    )}
                    {selectedItem.allowDelivery && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 text-[#111214] dark:text-zinc-200 font-semibold">
                          <Truck className="w-3.5 h-3.5" />
                          <span>إمكانية التوصيل بالتنسيق</span>
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Description & Transparency Note */}
              {selectedItem.description && (
                <div className="space-y-1.5">
                  <h4 className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2]">وصف المنتج</h4>
                  <p className="text-xs sm:text-sm text-[#5C5B57] dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                    {selectedItem.description}
                  </p>
                </div>
              )}

              {selectedItem.defectsNote && (
                <div className="p-3.5 rounded-lg border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/20 space-y-1">
                  <span className="text-xs font-bold text-amber-800 dark:text-amber-300 block">
                    ملاحظات الحالة والعيوب (للشفافية):
                  </span>
                  <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
                    {selectedItem.defectsNote}
                  </p>
                </div>
              )}

              {/* Seller Card & Privacy-Respecting Contact Actions */}
              <div className="p-4 rounded-xl border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-lg overflow-hidden border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] flex items-center justify-center shrink-0">
                      {selectedItem.sellerPhoto ? (
                        <img src={selectedItem.sellerPhoto} alt={selectedItem.sellerName} className="w-full h-full object-cover" />
                      ) : (
                        <Tag className="w-4 h-4 text-[#5C5B57]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#111214] dark:text-[#F4F4F2] truncate">
                        {selectedItem.sellerName}
                      </p>
                      <p className="text-[11px] text-[#5C5B57] dark:text-zinc-400">
                        {getSellerRoleLabel(selectedItem.sellerRole)} · نُشر في {formatArabicDate(selectedItem.createdAt)} {formatArabicTime(selectedItem.createdAt)}
                      </p>
                    </div>
                  </div>
                </div>

                {selectedItem.sellerId !== currentUid ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => handleChatWithSeller(selectedItem)}
                      className={`min-h-[42px] px-4 py-2 rounded-lg font-bold text-xs flex items-center gap-2 transition ${getThemeClasses('bg')} ${getThemeClasses('hover')}`}
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>مراسلة البائع عبر المنصة</span>
                    </button>

                    {selectedItem.contactPhone && (
                      revealedPhoneForId === selectedItem.id ? (
                        <a
                          href={`tel:${selectedItem.contactPhone.replace(/\s+/g, '')}`}
                          className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-[#111214] dark:text-[#F4F4F2] font-bold text-xs inline-flex items-center gap-2 tabular-nums"
                          dir="ltr"
                        >
                          <Phone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>{selectedItem.contactPhone}</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setRevealedPhoneForId(selectedItem.id)}
                          className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] text-[#111214] dark:text-[#F4F4F2] font-bold text-xs inline-flex items-center gap-2 transition"
                        >
                          <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                          <span>تواصل / إظهار رقم البائع</span>
                        </button>
                      )
                    )}
                  </div>
                ) : (
                  /* Owner Actions */
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openEditForm(selectedItem)}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] inline-flex items-center gap-1.5"
                    >
                      <Edit className="w-3.5 h-3.5" />
                      <span>تعديل</span>
                    </button>

                    {selectedItem.status !== 'sold' && (
                      <button
                        type="button"
                        disabled={updatingStatusId === selectedItem.id}
                        onClick={() => handleStatusChange(selectedItem, 'sold')}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تحديد كـ «تم البيع»</span>
                      </button>
                    )}

                    {selectedItem.status === 'active' && (
                      <button
                        type="button"
                        disabled={updatingStatusId === selectedItem.id}
                        onClick={() => handleStatusChange(selectedItem, 'reserved')}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>محجوز مؤقتاً</span>
                      </button>
                    )}

                    {selectedItem.status !== 'active' && (
                      <button
                        type="button"
                        disabled={updatingStatusId === selectedItem.id}
                        onClick={() => handleStatusChange(selectedItem, 'active')}
                        className="min-h-[40px] px-3.5 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Repeat className="w-3.5 h-3.5" />
                        <span>إعادة عرض للبيع</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => handleDeleteListing(selectedItem)}
                      className="min-h-[40px] px-3.5 py-2 rounded-lg border border-rose-200 dark:border-rose-800/70 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 hover:bg-rose-100 text-xs font-bold inline-flex items-center gap-1.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف الإعلان</span>
                    </button>
                  </div>
                )}

                {isAdmin && selectedItem.sellerId !== currentUid && (
                  <div className="pt-2 border-t border-[#E5E2DA] dark:border-[#232730] flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#5C5B57] dark:text-zinc-400">
                      صلاحيات المشرف:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteListing(selectedItem)}
                      className="min-h-[36px] px-3 py-1 rounded-lg border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 text-xs font-bold inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>إزالة الإعلان</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-start gap-2 text-[11px] text-[#5C5B57] dark:text-zinc-400">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span>نصيحة السلامة: افحص السلعة وجرّبها شخصياً عند الاستلام وتأكد من تطابق المواصفات قبل تسليم المبلغ.</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Used Product Modal */}
      {showFormModal && (
        <div
          className="fixed inset-0 z-[190] bg-black/65 flex items-center justify-center p-3 sm:p-4"
          dir="rtl"
          onClick={() => !isSaving && setShowFormModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl bg-white dark:bg-[#131519] border border-[#E5E2DA] dark:border-[#232730] shadow-2xl"
          >
            <div className="sticky top-0 z-10 px-5 py-4 bg-[#FAF9F6] dark:bg-[#101216] border-b border-[#E5E2DA] dark:border-[#232730] flex items-center justify-between">
              <div>
                <h3 className="font-display text-base sm:text-lg font-bold text-[#111214] dark:text-[#F4F4F2]">
                  {editingItem ? 'تعديل المنتج المستعمل' : 'عرض منتج مستعمل للبيع'}
                </h3>
                <p className="text-[11px] text-[#5C5B57] dark:text-zinc-400">
                  متاح لجميع الأعضاء والمتاجر والمندوبين بدون قيود
                </p>
              </div>
              <button
                type="button"
                disabled={isSaving}
                onClick={() => setShowFormModal(false)}
                aria-label="إغلاق"
                className="w-10 h-10 rounded-lg flex items-center justify-center text-[#5C5B57] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveListing} className="p-5 space-y-4">
              {/* Images Picker (up to 4) */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2] block">
                  صور المنتج الحقيقية (حتى 4 صور)
                </label>
                <div className="flex flex-wrap items-center gap-2.5">
                  {formImages.map((img, i) => (
                    <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden border border-[#E5E2DA] dark:border-[#232730]">
                      <img src={img} alt="" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => setFormImages((prev) => prev.filter((_, idx) => idx !== i))}
                        aria-label="حذف الصورة"
                        className="absolute top-1 left-1 w-6 h-6 rounded bg-black/70 text-white flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  {formImages.length < 4 && (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-20 h-20 rounded-lg border border-dashed border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] flex flex-col items-center justify-center gap-1 text-[11px] font-bold text-[#5C5B57] dark:text-zinc-400 transition"
                    >
                      <Upload className="w-4 h-4" />
                      <span>إضافة</span>
                    </button>
                  )}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleImagesUpload}
                    className="hidden"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2] block">
                  اسم المنتج *
                </label>
                <input
                  type="text"
                  required
                  maxLength={180}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="مثال: آيفون 14 برو 256 جيجا مستعمل نظيف"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] text-xs sm:text-sm font-bold text-[#111214] dark:text-[#F4F4F2] outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2] block">
                    القسم *
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] outline-none"
                  >
                    {USED_CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2] block">
                    حالة الاستخدام *
                  </label>
                  <select
                    value={formCondition}
                    onChange={(e) => setFormCondition(e.target.value as UsedCondition)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] outline-none"
                  >
                    {USED_CONDITIONS.map((c) => (
                      <option key={c.id} value={c.id}>{c.label} — {c.hint}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2] block">
                    السعر المطلوب (ر.ي) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    placeholder="مثال: 120000"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] text-xs sm:text-sm font-bold text-[#111214] dark:text-[#F4F4F2] outline-none tabular-nums"
                  />
                </div>

                <label className="min-h-[42px] px-3.5 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2]">
                    السعر قابل للتفاوض
                  </span>
                  <input
                    type="checkbox"
                    checked={formNegotiable}
                    onChange={(e) => setFormNegotiable(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2] block">
                    المدينة / المحافظة *
                  </label>
                  <select
                    value={formCity}
                    onChange={(e) => setFormCity(e.target.value)}
                    className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] outline-none"
                  >
                    {YEMEN_USED_CITIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2] block">
                    الحي / المنطقة (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formDistrict}
                    onChange={(e) => setFormDistrict(e.target.value)}
                    placeholder="مثال: حدة / كريتر / الستين"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2] block">
                    مدة الاستخدام (اختياري)
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={formUsageDuration}
                    onChange={(e) => setFormUsageDuration(e.target.value)}
                    placeholder="مثال: شهران / سنة واحدة"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] outline-none"
                  />
                </div>

                <label className="min-h-[42px] px-3.5 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] flex items-center justify-between gap-2 cursor-pointer">
                  <span className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2]">
                    يمكنني التوصيل / الشحن
                  </span>
                  <input
                    type="checkbox"
                    checked={formAllowDelivery}
                    onChange={(e) => setFormAllowDelivery(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600 cursor-pointer"
                  />
                </label>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2] block">
                  ملاحظات الحالة أو العيوب إن وجدت (اختياري)
                </label>
                <input
                  type="text"
                  maxLength={500}
                  value={formDefectsNote}
                  onChange={(e) => setFormDefectsNote(e.target.value)}
                  placeholder="مثال: البطارية 92%، يوجد خدش بسيط في الزاوية بدون أي تأثير"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] outline-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2] block">
                  تفاصيل إضافية (الملحقات، الضمان المتبقي، سبب البيع...)
                </label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="اكتب كافة التفاصيل التي تهم المشتري..."
                  className="w-full px-3.5 py-2.5 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] text-xs sm:text-sm font-medium text-[#111214] dark:text-[#F4F4F2] outline-none resize-none"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2] block">
                  رقم هاتف أو واتساب للتواصل (اختياري — مخفي ولا يظهر إلا لمن يضغط تواصل)
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={40}
                  value={formContactPhone}
                  onChange={(e) => setFormContactPhone(e.target.value)}
                  placeholder="77xxxxxxx"
                  className="w-full min-h-[42px] px-3.5 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] outline-none tabular-nums"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setShowFormModal(false)}
                  className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] text-xs font-bold text-[#5C5B57] dark:text-zinc-300"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className={`min-h-[42px] px-6 py-2 rounded-lg font-bold text-xs transition disabled:opacity-50 ${getThemeClasses('bg')} ${getThemeClasses('hover')}`}
                >
                  {isSaving ? 'جاري النشر...' : editingItem ? 'حفظ التعديلات' : 'نشر المنتج المستعمل'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
