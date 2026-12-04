import React, { useState, useEffect, useMemo } from 'react';
import { useAppContext } from '../AppContext';
import { db } from '../firebase';
import { doc, getDocFromServer, setDoc } from 'firebase/firestore';
import {
  User, Shield, LogOut, Camera, Loader2, LayoutDashboard, Moon, Sun,
  Lock, KeyRound, Palette, Bike, Store, BellRing, Repeat,
  Smartphone, Download, RefreshCw, CheckCircle2, AlertCircle, Eye, EyeOff, ExternalLink
} from 'lucide-react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { PLATFORM_THEMES } from '../lib/storeStyles';
import {
  APP_VERSION_EVENT,
  evaluateAppUpdateStatus,
  getInstalledAppVersion,
  refreshWebAppCachesAndReload,
  setInstalledAppVersion
} from '../lib/appVersion';
import { formatArabicDateTime } from '../lib/deviceSafe';

export default function Profile() {
  const {
    user,
    userData,
    isAdmin,
    isStore,
    isDelivery,
    logout,
    settings,
    getThemeClasses,
    isDarkMode,
    toggleDarkMode,
    updateUserProfile,
    changePassword,
    effectiveTheme,
    setUserTheme,
    allowUserThemeOverride
  } = useAppContext();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [photoURL, setPhotoURL] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState('');
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  // App Version & Update Check States
  const [installedVersion, setInstalledVersionState] = useState<string>(() => getInstalledAppVersion());
  const [liveSettingsOverride, setLiveSettingsOverride] = useState<Record<string, any> | null>(null);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [isApplyingUpdate, setIsApplyingUpdate] = useState(false);

  // Inline Change Password States
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPass, setShowCurrentPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (userData) {
      setName(userData.name || '');
      setPhone(userData.phone || '');
      setPhotoURL(userData.photoURL || '');
    }
  }, [userData]);

  useEffect(() => {
    const onVersionChanged = (e: Event) => {
      const custom = e as CustomEvent<{ version?: string }>;
      setInstalledVersionState(custom?.detail?.version || getInstalledAppVersion());
    };
    window.addEventListener(APP_VERSION_EVENT, onVersionChanged);
    return () => window.removeEventListener(APP_VERSION_EVENT, onVersionChanged);
  }, []);

  const effectiveSettingsForUpdate = liveSettingsOverride || settings;
  const updateStatus = useMemo(
    () => evaluateAppUpdateStatus(effectiveSettingsForUpdate, installedVersion),
    [effectiveSettingsForUpdate, installedVersion]
  );

  const handleCheckForUpdates = async () => {
    setIsCheckingUpdate(true);
    try {
      const snap = await getDocFromServer(doc(db, 'settings', 'global'));
      const latestData = snap.exists() ? (snap.data() as Record<string, any>) : settings;
      setLiveSettingsOverride(latestData);
      const checked = evaluateAppUpdateStatus(latestData, getInstalledAppVersion());
      if (checked.hasUpdate) {
        toast.success(`يتوفر تحديث جديد للتطبيق (v${checked.latestVersion})`, { id: 'check-update-toast' });
      } else {
        toast.success('أنت تستخدم آخر تحديث متاح حالياً', { id: 'check-update-toast' });
      }
    } catch {
      const fallbackChecked = evaluateAppUpdateStatus(settings, getInstalledAppVersion());
      if (fallbackChecked.hasUpdate) {
        toast.success(`يتوفر تحديث جديد (v${fallbackChecked.latestVersion})`, { id: 'check-update-toast' });
      } else {
        toast.success('نسختك محدثة حسب آخر البيانات المتوفرة', { id: 'check-update-toast' });
      }
    } finally {
      setIsCheckingUpdate(false);
    }
  };

  const handleConfirmAppUpdate = async () => {
    setIsApplyingUpdate(true);
    setInstalledAppVersion(updateStatus.latestVersion);
    setInstalledVersionState(updateStatus.latestVersion);
    toast.success(`تم تحديث حالة تطبيقك إلى الإصدار v${updateStatus.latestVersion}`);
    if (!updateStatus.downloadUrl) {
      await refreshWebAppCachesAndReload(updateStatus.latestVersion);
    } else {
      setIsApplyingUpdate(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 1024 * 1024) {
      toast.error("حجم الصورة كبير جداً (الأقصى 1 ميجابايت)");
      return;
    }

    setIsUploading(true);
    try {
      const reader = new FileReader();
      const promise = new Promise<string>((resolve) => {
        reader.onloadend = () => resolve(reader.result as string);
      });
      reader.readAsDataURL(file);
      const result = await promise;
      setPhotoURL(result);
      toast.success("تم اختيار الصورة، اضغط حفظ لتطبيق التغييرات");
    } catch (error) {
      console.error(error);
      toast.error("فشل معالجة الصورة");
    } finally {
      setIsUploading(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setIsSubmitting(true);
    setMessage('');
    try {
      const targetUid = (user.email?.toLowerCase() === '1ismaai0lll@gmail.com' || user.uid === 'u_32cd7332ee7ec2e0c1121512')
        ? 'MQAwCYqFztd2PZbV1fRMxKRqoYX2'
        : user.uid;

      await setDoc(doc(db, 'users', targetUid), {
        name,
        phone,
        photoURL
      }, { merge: true });

      await updateUserProfile({ name, phone, photoURL });

      if (isAdmin || isStore) {
        await setDoc(doc(db, 'storeProfiles', targetUid), {
          name,
          logoUrl: photoURL,
          whatsapp: phone
        }, { merge: true }).catch(() => {});
      }

      setMessage('تم التحديث بنجاح!');
      toast.success("تم تحديث وحفظ الملف الشخصي بنجاح");
      setTimeout(() => setMessage(''), 3000);
    } catch (error) {
      console.error(error);
      setMessage('حدث خطأ أثناء التحديث.');
      toast.error("حدث خطأ أثناء حفظ التعديلات");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordFeedback(null);

    const trimmedNew = newPassword.trim();
    const trimmedConfirm = confirmPassword.trim();
    const trimmedCurrent = currentPassword.trim();

    if (trimmedNew.length < 6) {
      setPasswordFeedback({ type: 'error', text: 'يجب أن تتكون كلمة المرور الجديدة من 6 أحرف على الأقل' });
      return;
    }

    if (trimmedNew !== trimmedConfirm) {
      setPasswordFeedback({ type: 'error', text: 'كلمتا المرور غير متطابقتين، يرجى التحقق والمحاولة مجدداً' });
      return;
    }

    setIsChangingPassword(true);
    try {
      const result = await changePassword(trimmedNew, trimmedCurrent || undefined);
      if (result.success) {
        setPasswordFeedback({ type: 'success', text: result.message || 'تم تغيير كلمة المرور بنجاح' });
        toast.success(result.message || 'تم تغيير كلمة المرور بنجاح');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setTimeout(() => setShowPasswordForm(false), 1600);
      } else {
        setPasswordFeedback({ type: 'error', text: result.message || 'تعذر تغيير كلمة المرور' });
        toast.error(result.message || 'تعذر تغيير كلمة المرور');
      }
    } catch (err: any) {
      const errMsg = err?.message || 'حدث خطأ غير متوقع أثناء تغيير كلمة المرور';
      setPasswordFeedback({ type: 'error', text: errMsg });
      toast.error(errMsg);
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (!user) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4" dir="rtl">
        <div className="w-16 h-16 rounded-lg bg-[#EFEDE6] dark:bg-[#1C1F26] border border-[#E5E2DA] dark:border-[#232730] flex items-center justify-center mb-4">
          <User className="h-8 w-8 text-[#5C5B57] dark:text-zinc-400" />
        </div>
        <h2 className="font-display text-2xl font-extrabold text-[#111214] dark:text-[#F4F4F2] mb-2">الملف الشخصي</h2>
        <p className="text-sm text-[#5C5B57] dark:text-zinc-400 font-medium mb-5">
          الرجاء تسجيل الدخول لعرض وإدارة حسابك الشخصي
        </p>
        <Link
          to="/login"
          className={`${getThemeClasses('bg')} ${getThemeClasses('hover')} min-h-[44px] px-6 py-2.5 rounded-lg text-sm font-bold transition-colors inline-flex items-center`}
        >
          تسجيل الدخول
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16" dir="rtl">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#E5E2DA] dark:border-[#232730] pb-5">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#111214] dark:text-[#F4F4F2] tracking-tight">
            إعدادات حسابي
          </h1>
          <p className="text-xs sm:text-sm text-[#5C5B57] dark:text-zinc-400 mt-1">
            تحديث بياناتك الشخصية، تغيير كلمة المرور، حالة تحديث التطبيق، وتفضيلات المظهر
          </p>
        </div>

        <button
          type="button"
          onClick={toggleDarkMode}
          className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-[#111214] dark:text-[#F4F4F2] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] transition-colors flex items-center gap-2 text-xs font-bold"
        >
          {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          <span>{isDarkMode ? 'الوضع النهاري' : 'الوضع الليلي'}</span>
        </button>
      </div>

      {/* 12-Column Settings Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Identity & Quick Navigation Column */}
        <div className="lg:col-span-4 space-y-5">
          <div className="p-6 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] flex flex-col items-center text-center">
            <div className="relative">
              <div className="w-24 h-24 rounded-lg border border-[#E5E2DA] dark:border-[#232730] overflow-hidden bg-[#EFEDE6] dark:bg-[#1C1F26] flex items-center justify-center relative">
                {photoURL ? (
                  <img src={photoURL} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <User className="h-10 w-10 text-[#5C5B57]" />
                )}
                {isUploading && (
                  <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 text-white animate-spin" />
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className={`absolute -bottom-1.5 -left-1.5 p-2 ${getThemeClasses('bg')} ${getThemeClasses('hover')} rounded-md border border-white dark:border-[#131519] transition-colors`}
                title="تغيير الصورة"
              >
                <Camera className="w-3.5 h-3.5" />
              </button>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImageUpload}
                accept="image/*"
                className="hidden"
              />
            </div>

            <h2 className="font-display text-lg font-extrabold text-[#111214] dark:text-[#F4F4F2] mt-4">
              {name || 'مستخدم جديد'}
            </h2>
            <p dir="ltr" className="text-xs font-medium text-[#5C5B57] dark:text-zinc-400 mt-0.5">{user.email}</p>

            {isAdmin && (
              <div className="mt-4 w-full p-3 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] flex items-center gap-2.5 text-right">
                <Shield className={`h-4 w-4 shrink-0 ${getThemeClasses('text')}`} />
                <span className="text-xs font-bold text-[#111214] dark:text-[#F4F4F2]">حساب إداري معتمد</span>
              </div>
            )}

            <div className="w-full space-y-2 mt-5 pt-5 border-t border-[#E5E2DA] dark:border-[#232730]">
              {(isAdmin || isStore) && (
                <>
                  <Link
                    to="/admin"
                    className={`w-full min-h-[42px] flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold text-xs transition-colors ${getThemeClasses('bg')} ${getThemeClasses('hover')}`}
                  >
                    <LayoutDashboard className="w-4 h-4" />
                    <span>الانتقال إلى لوحة التحكم</span>
                  </Link>
                  <Link
                    to="/admin?tab=store-profile"
                    className="w-full min-h-[42px] flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold text-xs border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] hover:bg-[#EFEDE6] dark:hover:bg-[#232730] text-[#111214] dark:text-[#F4F4F2] transition-colors"
                  >
                    <Store className="w-4 h-4" />
                    <span>إدارة الملف التجاري والعنوان الفعلي</span>
                  </Link>
                </>
              )}

              {isDelivery && (
                <Link
                  to="/delivery"
                  className="w-full min-h-[42px] flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold text-xs border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] hover:bg-[#EFEDE6] dark:hover:bg-[#232730] transition-colors"
                >
                  <Bike className="w-4 h-4" />
                  <span>بوابة مندوب التوصيل</span>
                </Link>
              )}

              <Link
                to="/used"
                className="w-full min-h-[42px] flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold text-xs border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] hover:bg-[#EFEDE6] dark:hover:bg-[#232730] text-[#111214] dark:text-[#F4F4F2] transition-colors"
              >
                <Repeat className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>قسم المستعمل — اعرض منتجاً للبيع</span>
              </Link>

              <Link
                to="/watchlist"
                className="w-full min-h-[42px] flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-bold text-xs border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] hover:bg-[#EFEDE6] dark:hover:bg-[#232730] text-[#111214] dark:text-[#F4F4F2] transition-colors"
              >
                <BellRing className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                <span>المفضلة ورادار الأسعار</span>
              </Link>

              <button
                type="button"
                onClick={() => logout()}
                className="w-full min-h-[42px] flex items-center justify-center gap-2 border border-rose-200 dark:border-rose-900/50 text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 font-bold text-xs rounded-lg py-2 transition-colors"
              >
                <LogOut className="h-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </div>

          {/* Theme Palette Switcher */}
          <div className="p-5 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Palette className={`w-4 h-4 ${getThemeClasses('text')}`} />
                <h3 className="font-bold text-sm text-[#111214] dark:text-[#F4F4F2]">نمط وألوان المنصة</h3>
              </div>
              <span className="text-[11px] font-semibold text-[#5C5B57] dark:text-zinc-400">
                {allowUserThemeOverride ? 'تخصيص حر' : 'موحد'}
              </span>
            </div>

            {allowUserThemeOverride ? (
              <div className="grid grid-cols-3 gap-2">
                {PLATFORM_THEMES.map((t) => {
                  const isSelected = effectiveTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        setUserTheme(t.id);
                        toast.success(`تم تغيير ستايل الموقع إلى ${t.shortName}`, { id: 'theme-change' });
                      }}
                      className={`flex flex-col items-center gap-1.5 p-2 rounded-lg border transition-colors ${
                        isSelected
                          ? 'bg-[#EFEDE6] dark:bg-[#1C1F26] border-[#111214] dark:border-white'
                          : 'border-[#E5E2DA] dark:border-[#232730] hover:bg-[#FAF9F6] dark:hover:bg-[#1C1F26]'
                      }`}
                    >
                      <div
                        className={`w-5 h-5 rounded-md border ${t.id === 'white' ? 'border-[#111214]/30' : 'border-transparent'}`}
                        style={{ backgroundColor: t.color }}
                      />
                      <span className="text-[10px] font-bold text-[#111214] dark:text-zinc-200 whitespace-nowrap">{t.shortName}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="p-3 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] text-xs flex items-center gap-2.5 text-[#5C5B57] dark:text-zinc-300">
                <Lock className="w-4 h-4 shrink-0" />
                <span>تم توحيد مظهر المنصة من قبل الإدارة ({effectiveTheme}).</span>
              </div>
            )}
          </div>
        </div>

        {/* Account Forms Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Personal Info Form */}
          <div className="p-5 sm:p-6 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] space-y-5">
            <div className="pb-3 border-b border-[#E5E2DA] dark:border-[#232730]">
              <h3 className="font-display text-base font-extrabold text-[#111214] dark:text-[#F4F4F2]">المعلومات الشخصية</h3>
              <p className="text-xs text-[#5C5B57] dark:text-zinc-400">تظهر هذه البيانات في طلباتك وللتواصل مع المتاجر والمندوبين</p>
            </div>

            {message && (
              <div className={`p-3 rounded-lg text-xs font-bold border ${
                message.includes('نجاح')
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                  : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
              }`}>
                {message}
              </div>
            )}

            <form onSubmit={handleUpdate} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold mb-1.5 text-[#111214] dark:text-zinc-300">الاسم الكريم</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={e => setName(e.target.value)}
                  className="w-full min-h-[44px] border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] text-[#111214] dark:text-[#F4F4F2] rounded-lg px-3.5 py-2.5 text-sm font-bold outline-none focus:border-[#111214] dark:focus:border-zinc-400 text-right"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1.5 text-[#111214] dark:text-zinc-300">رقم الهاتف (اختياري)</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  className="w-full min-h-[44px] border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] text-[#111214] dark:text-[#F4F4F2] rounded-lg px-3.5 py-2.5 text-sm font-bold outline-none focus:border-[#111214] dark:focus:border-zinc-400 text-left"
                  dir="ltr"
                  placeholder="+967..."
                />
              </div>
              <div className="sm:col-span-2 flex justify-end pt-1">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`${getThemeClasses('bg')} ${getThemeClasses('hover')} font-bold text-sm rounded-lg px-6 py-2.5 transition-colors disabled:opacity-50 min-h-[44px]`}
                >
                  {isSubmitting ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                </button>
              </div>
            </form>
          </div>

          {/* Security & Change Password Section */}
          <div className="p-5 sm:p-6 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] flex items-center justify-center shrink-0">
                  <KeyRound className={`w-5 h-5 ${getThemeClasses('text')}`} />
                </div>
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#111214] dark:text-[#F4F4F2]">
                    الأمان وتغيير كلمة المرور
                  </h3>
                  <p className="text-xs text-[#5C5B57] dark:text-zinc-400 mt-0.5">
                    حدّث كلمة المرور لحماية حسابك بشكل فوري من داخل إعدادات حسابك
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowPasswordForm((prev) => !prev);
                  setPasswordFeedback(null);
                }}
                className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-bold transition-colors flex items-center gap-2 ${
                  showPasswordForm
                    ? 'border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] text-[#111214] dark:text-[#F4F4F2]'
                    : `${getThemeClasses('bg')} ${getThemeClasses('hover')}`
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{showPasswordForm ? 'إخفاء النموذج' : 'تغيير كلمة المرور'}</span>
              </button>
            </div>

            {showPasswordForm && (
              <form
                onSubmit={handlePasswordSubmit}
                className="pt-4 border-t border-[#E5E2DA] dark:border-[#232730] space-y-4"
              >
                {passwordFeedback && (
                  <div
                    className={`p-3 rounded-lg text-xs font-bold border flex items-center gap-2 ${
                      passwordFeedback.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                        : 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800'
                    }`}
                  >
                    {passwordFeedback.type === 'success' ? (
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{passwordFeedback.text}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div>
                    <label className="block text-xs font-bold mb-1.5 text-[#111214] dark:text-zinc-300">
                      كلمة المرور الحالية (اختياري)
                    </label>
                    <div className="relative">
                      <input
                        type={showCurrentPass ? 'text' : 'password'}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        dir="ltr"
                        placeholder="••••••••"
                        className="w-full min-h-[44px] border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] text-[#111214] dark:text-[#F4F4F2] rounded-lg pr-3 pl-10 py-2.5 text-sm font-bold outline-none focus:border-[#111214] dark:focus:border-zinc-400 text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPass(!showCurrentPass)}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C5B57] dark:text-zinc-400 hover:text-[#111214] dark:hover:text-white"
                        aria-label="إظهار أو إخفاء كلمة المرور الحالية"
                      >
                        {showCurrentPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1.5 text-[#111214] dark:text-zinc-300">
                      كلمة المرور الجديدة
                    </label>
                    <div className="relative">
                      <input
                        type={showNewPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        dir="ltr"
                        placeholder="6 أحرف على الأقل"
                        className="w-full min-h-[44px] border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] text-[#111214] dark:text-[#F4F4F2] rounded-lg pr-3 pl-10 py-2.5 text-sm font-bold outline-none focus:border-[#111214] dark:focus:border-zinc-400 text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPass(!showNewPass)}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C5B57] dark:text-zinc-400 hover:text-[#111214] dark:hover:text-white"
                        aria-label="إظهار أو إخفاء كلمة المرور الجديدة"
                      >
                        {showNewPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold mb-1.5 text-[#111214] dark:text-zinc-300">
                      تأكيد كلمة المرور الجديدة
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPass ? 'text' : 'password'}
                        required
                        minLength={6}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        dir="ltr"
                        placeholder="أعد كتابة كلمة المرور"
                        className="w-full min-h-[44px] border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] text-[#111214] dark:text-[#F4F4F2] rounded-lg pr-3 pl-10 py-2.5 text-sm font-bold outline-none focus:border-[#111214] dark:focus:border-zinc-400 text-left"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPass(!showConfirmPass)}
                        className="absolute left-2.5 top-1/2 -translate-y-1/2 p-1 text-[#5C5B57] dark:text-zinc-400 hover:text-[#111214] dark:hover:text-white"
                        aria-label="إظهار أو إخفاء تأكيد كلمة المرور"
                      >
                        {showConfirmPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <Link
                    to="/change-password"
                    className="text-xs font-bold text-[#5C5B57] dark:text-zinc-400 hover:underline underline-offset-4"
                  >
                    الانتقال لصفحة تغيير كلمة المرور المستقلة
                  </Link>
                  <button
                    type="submit"
                    disabled={isChangingPassword}
                    className={`${getThemeClasses('bg')} ${getThemeClasses('hover')} min-h-[44px] px-6 py-2.5 rounded-lg text-sm font-bold transition-colors disabled:opacity-50 inline-flex items-center gap-2`}
                  >
                    {isChangingPassword ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lock className="w-4 h-4" />}
                    <span>{isChangingPassword ? 'جاري التحديث...' : 'حفظ كلمة المرور الجديدة'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>

          {/* App Version & Live Update Checker */}
          <div className="p-5 sm:p-6 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E5E2DA] dark:border-[#232730]">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] flex items-center justify-center shrink-0">
                  <Smartphone className={`w-5 h-5 ${getThemeClasses('text')}`} />
                </div>
                <div>
                  <h3 className="font-display text-base font-extrabold text-[#111214] dark:text-[#F4F4F2]">
                    حالة تحديث التطبيق والإصدار
                  </h3>
                  <p className="text-xs text-[#5C5B57] dark:text-zinc-400 mt-0.5">
                    تحقق مما إذا كنت تستخدم أحدث نسخة من {settings?.storeName || 'متجر محيط'} أو حمّل التحديث الجديد
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCheckForUpdates}
                disabled={isCheckingUpdate}
                className="min-h-[42px] px-4 py-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#1C1F26] hover:bg-[#EFEDE6] dark:hover:bg-[#232730] text-xs font-bold text-[#111214] dark:text-[#F4F4F2] transition-colors inline-flex items-center gap-2 disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isCheckingUpdate ? 'animate-spin' : ''}`} />
                <span>{isCheckingUpdate ? 'جاري الفحص...' : 'التحقق من التحديثات'}</span>
              </button>
            </div>

            {updateStatus.hasUpdate ? (
              <div className="p-4 rounded-lg border border-amber-300 dark:border-amber-800/70 bg-amber-50/70 dark:bg-amber-950/25 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-extrabold text-[#111214] dark:text-[#F4F4F2]">
                        يتوفر تحديث جديد — نسختك الحالية بحاجة إلى تحديث
                      </p>
                      <p className="text-xs text-[#5C5B57] dark:text-zinc-300 mt-0.5">
                        {updateStatus.publishedAt
                          ? `تاريخ الإصدار: ${formatArabicDateTime(updateStatus.publishedAt)}`
                          : 'تم إصدار نسخة أحدث تحتوي على تحسينات ومزايا جديدة'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-md border border-amber-300 dark:border-amber-700 bg-white dark:bg-[#131519] text-xs font-bold text-amber-800 dark:text-amber-300">
                    تحديث متاح
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519]">
                    <span className="block text-[11px] font-semibold text-[#5C5B57] dark:text-zinc-400">إصدارك الحالي</span>
                    <span dir="ltr" className="block font-mono text-sm font-extrabold text-[#111214] dark:text-[#F4F4F2] mt-0.5 tabular-nums">
                      v{updateStatus.currentVersion}
                    </span>
                  </div>
                  <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30">
                    <span className="block text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">آخر تحديث متوفر</span>
                    <span dir="ltr" className="block font-mono text-sm font-extrabold text-emerald-800 dark:text-emerald-200 mt-0.5 tabular-nums">
                      v{updateStatus.latestVersion}
                    </span>
                  </div>
                </div>

                {updateStatus.releaseNotes && (
                  <div className="p-3 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-xs text-[#5C5B57] dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                    <span className="font-bold text-[#111214] dark:text-[#F4F4F2] block mb-1">ما الجديد في التحديث:</span>
                    {updateStatus.releaseNotes}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  {updateStatus.downloadUrl && (
                    <a
                      href={updateStatus.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-extrabold inline-flex items-center gap-2 transition-colors ${getThemeClasses('bg')} ${getThemeClasses('hover')}`}
                    >
                      <Download className="w-4 h-4" />
                      <span>تحميل التحديث الآن (v{updateStatus.latestVersion})</span>
                      <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={handleConfirmAppUpdate}
                    disabled={isApplyingUpdate}
                    className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-colors disabled:opacity-50 ${
                      updateStatus.downloadUrl
                        ? 'border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] text-[#111214] dark:text-[#F4F4F2]'
                        : `${getThemeClasses('bg')} ${getThemeClasses('hover')}`
                    }`}
                  >
                    {isApplyingUpdate ? (
                      <RefreshCw className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    )}
                    <span>
                      {updateStatus.downloadUrl
                        ? `قمت بتثبيت الإصدار v${updateStatus.latestVersion}`
                        : `تحديث التطبيق إلى v${updateStatus.latestVersion}`}
                    </span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-lg border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/60 dark:bg-emerald-950/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-sm font-extrabold text-[#111214] dark:text-[#F4F4F2]">
                      أنت تستخدم آخر تحديث متاح
                    </p>
                    <p className="text-xs text-[#5C5B57] dark:text-zinc-300 mt-0.5">
                      نسختك الحالية هي{' '}
                      <span dir="ltr" className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-300">
                        v{updateStatus.currentVersion}
                      </span>
                      {updateStatus.enabled && updateStatus.latestVersion ? (
                        <>
                          {' '}· أحدث نسخة منشورة:{' '}
                          <span dir="ltr" className="font-mono font-bold tabular-nums">
                            v{updateStatus.latestVersion}
                          </span>
                        </>
                      ) : null}
                    </p>
                  </div>
                </div>

                {updateStatus.downloadUrl && (
                  <a
                    href={updateStatus.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[38px] px-3.5 py-2 rounded-lg border border-emerald-300 dark:border-emerald-700 bg-white dark:bg-[#131519] text-xs font-bold text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>رابط تحميل النسخة</span>
                  </a>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
