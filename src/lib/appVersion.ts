import { safeLocalGet, safeLocalSet } from './deviceSafe';

export const CURRENT_APP_BUILT_VERSION = '1.0.0';

const INSTALLED_VERSION_KEY = 'moheet_installed_app_version_v1';
const DISMISSED_UPDATE_KEY = 'moheet_dismissed_app_update_id_v1';
export const APP_VERSION_EVENT = 'moheet-app-version-changed';

export function cleanVersionString(raw: unknown): string {
  return String(raw || '')
    .trim()
    .replace(/^[vV]+/, '')
    .trim();
}

export function compareAppVersions(v1Raw: string, v2Raw: string): number {
  const v1 = cleanVersionString(v1Raw);
  const v2 = cleanVersionString(v2Raw);
  if (!v1 && !v2) return 0;
  if (!v1) return -1;
  if (!v2) return 1;

  const p1 = v1.split(/[.\-_+]/).map((part) => {
    const n = parseInt(part.replace(/\D/g, ''), 10);
    return Number.isFinite(n) ? n : 0;
  });
  const p2 = v2.split(/[.\-_+]/).map((part) => {
    const n = parseInt(part.replace(/\D/g, ''), 10);
    return Number.isFinite(n) ? n : 0;
  });

  const maxLen = Math.max(p1.length, p2.length);
  for (let i = 0; i < maxLen; i += 1) {
    const a = p1[i] || 0;
    const b = p2[i] || 0;
    if (a < b) return -1;
    if (a > b) return 1;
  }
  return 0;
}

export function getInstalledAppVersion(): string {
  const saved = cleanVersionString(safeLocalGet(INSTALLED_VERSION_KEY));
  if (!saved) return CURRENT_APP_BUILT_VERSION;
  return compareAppVersions(saved, CURRENT_APP_BUILT_VERSION) >= 0
    ? saved
    : CURRENT_APP_BUILT_VERSION;
}

export function setInstalledAppVersion(version: string): string {
  const clean = cleanVersionString(version) || CURRENT_APP_BUILT_VERSION;
  safeLocalSet(INSTALLED_VERSION_KEY, clean);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(APP_VERSION_EVENT, { detail: { version: clean } }));
  }
  return clean;
}

export function getDismissedAppUpdateId(): string {
  return String(safeLocalGet(DISMISSED_UPDATE_KEY) || '');
}

export function setDismissedAppUpdateId(updateId: string): void {
  if (!updateId) return;
  safeLocalSet(DISMISSED_UPDATE_KEY, updateId);
}

export function normalizeAppDownloadUrl(rawUrl: unknown): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export interface AppUpdateStatus {
  enabled: boolean;
  hasUpdate: boolean;
  isUpToDate: boolean;
  currentVersion: string;
  latestVersion: string;
  downloadUrl: string;
  releaseNotes: string;
  forceUpdate: boolean;
  updateId: string;
  publishedAt: string;
}

export function evaluateAppUpdateStatus(
  settings: Record<string, any> | null | undefined,
  currentVersionInput?: string
): AppUpdateStatus {
  const currentVersion = cleanVersionString(currentVersionInput || getInstalledAppVersion()) || CURRENT_APP_BUILT_VERSION;
  const enabled = Boolean(settings?.appUpdateEnabled);
  const rawLatest = cleanVersionString(settings?.appLatestVersion);
  const latestVersion = rawLatest || currentVersion;
  const downloadUrl = normalizeAppDownloadUrl(settings?.appDownloadUrl);
  const releaseNotes = String(settings?.appReleaseNotes || '').trim();
  const forceUpdate = Boolean(settings?.appForceUpdate);
  const updateId = String(settings?.appUpdateId || (rawLatest ? `v_${rawLatest}` : '')).trim();
  const publishedAt = String(settings?.appUpdatePublishedAt || '').trim();

  const hasUpdate = enabled && Boolean(rawLatest) && compareAppVersions(currentVersion, rawLatest) < 0;

  return {
    enabled,
    hasUpdate,
    isUpToDate: !hasUpdate,
    currentVersion,
    latestVersion,
    downloadUrl,
    releaseNotes,
    forceUpdate,
    updateId,
    publishedAt,
  };
}

export async function refreshWebAppCachesAndReload(latestVersion?: string): Promise<void> {
  if (latestVersion) {
    setInstalledAppVersion(latestVersion);
  }
  try {
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
  } catch {}
  window.location.reload();
}
