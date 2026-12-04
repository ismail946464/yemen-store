import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, CheckCircle2, X, ExternalLink, Sparkles, ArrowUpCircle } from 'lucide-react';
import { useAppContext } from '../AppContext';
import {
  APP_VERSION_EVENT,
  evaluateAppUpdateStatus,
  getDismissedAppUpdateId,
  getInstalledAppVersion,
  refreshWebAppCachesAndReload,
  setDismissedAppUpdateId,
  setInstalledAppVersion,
} from '../lib/appVersion';
import { formatArabicDateTime } from '../lib/deviceSafe';
import toast from 'react-hot-toast';

export default function AppUpdateBanner() {
  const { settings, getThemeClasses } = useAppContext();
  const [installedVersion, setInstalledVersionState] = useState<string>(() => getInstalledAppVersion());
  const [dismissedUpdateId, setDismissedUpdateIdState] = useState<string>(() => getDismissedAppUpdateId());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isReloading, setIsReloading] = useState(false);

  useEffect(() => {
    const onVersionChanged = (e: Event) => {
      const custom = e as CustomEvent<{ version?: string }>;
      setInstalledVersionState(custom?.detail?.version || getInstalledAppVersion());
    };
    window.addEventListener(APP_VERSION_EVENT, onVersionChanged);
    return () => window.removeEventListener(APP_VERSION_EVENT, onVersionChanged);
  }, []);

  const status = useMemo(
    () => evaluateAppUpdateStatus(settings, installedVersion),
    [settings, installedVersion]
  );

  // Automatically open update dialog once per new updateId pushed by admin (or always if forced)
  useEffect(() => {
    if (!status.hasUpdate) {
      setIsModalOpen(false);
      return;
    }
    if (status.forceUpdate || (status.updateId && status.updateId !== dismissedUpdateId)) {
      setIsModalOpen(true);
    }
  }, [status.hasUpdate, status.forceUpdate, status.updateId, dismissedUpdateId]);

  if (!status.hasUpdate) return null;

  const handleDismissModal = () => {
    if (status.forceUpdate) return;
    if (status.updateId) {
      setDismissedAppUpdateId(status.updateId);
      setDismissedUpdateIdState(status.updateId);
    }
    setIsModalOpen(false);
  };

  const handleConfirmUpdated = async () => {
    setIsReloading(true);
    setInstalledAppVersion(status.latestVersion);
    toast.success(`تم تأكيد التحديث إلى الإصدار ${status.latestVersion}`);
    if (!status.downloadUrl) {
      await refreshWebAppCachesAndReload(status.latestVersion);
    } else {
      setIsModalOpen(false);
      setIsReloading(false);
    }
  };

  return (
    <>
      {/* Persistent Top Update Notification Bar */}
      <div
        dir="rtl"
        className="bg-emerald-950 text-white border-b border-emerald-800/70 px-4 py-2.5 relative z-[95]"
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-emerald-600/30 border border-emerald-500/40 flex items-center justify-center shrink-0">
              <ArrowUpCircle className="w-4 h-4 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold truncate">
                يتوفر تحديث جديد لتطبيق {settings?.storeName || 'متجر محيط'} (v{status.latestVersion})
              </p>
              <p className="text-[11px] text-emerald-200/90 truncate">
                نسختك الحالية: <span className="font-mono tabular-nums">v{status.currentVersion}</span>
                {status.releaseNotes ? ` · ${status.releaseNotes}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {status.downloadUrl ? (
              <a
                href={status.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0B1712] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>تحميل التحديث</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={handleConfirmUpdated}
                disabled={isReloading}
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-[#0B1712] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isReloading ? 'animate-spin' : ''}`} />
                <span>تحديث الآن</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-emerald-700/80 bg-emerald-900/60 hover:bg-emerald-900 text-xs font-bold text-emerald-100 transition-colors whitespace-nowrap"
            >
              التفاصيل
            </button>
          </div>
        </div>
      </div>

      {/* Detailed Update Alert Modal */}
      {isModalOpen && (
        <div
          dir="rtl"
          className="fixed inset-0 z-[2100] flex items-center justify-center p-4 bg-black/65 backdrop-blur-xs"
          onClick={handleDismissModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] overflow-hidden shadow-2xl"
          >
            {/* Header */}
            <div className="px-5 py-4 bg-[#FAF9F6] dark:bg-[#101216] border-b border-[#E5E2DA] dark:border-[#232730] flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${getThemeClasses('bg')}`}>
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-display text-base sm:text-lg font-extrabold text-[#111214] dark:text-[#F4F4F2]">
                    تحديث جديد متوفر للتطبيق
                  </h3>
                  <p className="text-xs text-[#5C5B57] dark:text-zinc-400 mt-0.5">
                    {settings?.storeName || 'متجر محيط'}
                    {status.publishedAt ? ` · ${formatArabicDateTime(status.publishedAt)}` : ''}
                  </p>
                </div>
              </div>

              {!status.forceUpdate && (
                <button
                  type="button"
                  onClick={handleDismissModal}
                  aria-label="إغلاق"
                  className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5C5B57] dark:text-zinc-400 hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Body */}
            <div className="p-5 space-y-4">
              {/* Version Comparison Row */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216]">
                  <span className="block text-[11px] font-semibold text-[#5C5B57] dark:text-zinc-400">
                    إصدارك الحالي
                  </span>
                  <span className="block font-mono text-sm font-extrabold text-[#111214] dark:text-[#F4F4F2] mt-0.5 tabular-nums" dir="ltr">
                    v{status.currentVersion}
                  </span>
                </div>
                <div className="p-3 rounded-lg border border-emerald-200 dark:border-emerald-800/60 bg-emerald-50/70 dark:bg-emerald-950/30">
                  <span className="block text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                    التحديث الجديد
                  </span>
                  <span className="block font-mono text-sm font-extrabold text-emerald-800 dark:text-emerald-200 mt-0.5 tabular-nums" dir="ltr">
                    v{status.latestVersion}
                  </span>
                </div>
              </div>

              {status.releaseNotes && (
                <div className="p-3.5 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] space-y-1">
                  <span className="block text-xs font-bold text-[#111214] dark:text-[#F4F4F2]">
                    ما الجديد في هذا التحديث:
                  </span>
                  <p className="text-xs text-[#5C5B57] dark:text-zinc-300 leading-relaxed whitespace-pre-line">
                    {status.releaseNotes}
                  </p>
                </div>
              )}

              <div className="space-y-2 pt-1">
                {status.downloadUrl && (
                  <a
                    href={status.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`w-full min-h-[44px] px-4 py-2.5 rounded-lg font-bold text-sm flex items-center justify-center gap-2 transition-colors ${getThemeClasses('bg')} ${getThemeClasses('hover')}`}
                  >
                    <Download className="w-4 h-4" />
                    <span>تحميل التحديث الآن (v{status.latestVersion})</span>
                    <ExternalLink className="w-3.5 h-3.5 opacity-80" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={handleConfirmUpdated}
                  disabled={isReloading}
                  className={`w-full min-h-[42px] px-4 py-2 rounded-lg font-bold text-xs flex items-center justify-center gap-2 transition-colors disabled:opacity-50 ${
                    status.downloadUrl
                      ? 'border border-[#E5E2DA] dark:border-[#232730] bg-[#FAF9F6] dark:bg-[#101216] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] text-[#111214] dark:text-[#F4F4F2]'
                      : `${getThemeClasses('bg')} ${getThemeClasses('hover')}`
                  }`}
                >
                  {isReloading ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  )}
                  <span>
                    {status.downloadUrl
                      ? `قمت بتثبيت الإصدار v${status.latestVersion} بالفعل`
                      : `تحديث التطبيق إلى الإصدار v${status.latestVersion}`}
                  </span>
                </button>

                {!status.forceUpdate && (
                  <button
                    type="button"
                    onClick={handleDismissModal}
                    className="w-full min-h-[38px] px-4 py-2 rounded-lg text-xs font-bold text-[#5C5B57] dark:text-zinc-400 hover:text-[#111214] dark:hover:text-[#F4F4F2] transition-colors"
                  >
                    تذكيري لاحقاً
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
