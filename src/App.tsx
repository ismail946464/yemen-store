/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Suspense, lazy, useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, useNavigate, useLocation } from 'react-router-dom';
import { Store, ShoppingBag, User as UserIcon, Bot, MessageSquare, Bike, Gavel, X, Sun, Moon, Search, Repeat } from 'lucide-react';
import { AppProvider, useAppContext } from './AppContext';
import { Toaster } from 'react-hot-toast';
import DisclaimerModal from './components/DisclaimerModal';
import InstallPrompt from './components/InstallPrompt';
import AppUpdateBanner from './components/AppUpdateBanner';
import NotificationCenter from './components/NotificationCenter';
import BottomNav from './components/BottomNav';
import ScrollToTopButton from './components/ScrollToTopButton';
import { PageLoadingSkeleton } from './components/Skeletons';
import StoreFront from './pages/StoreFront';
import { DEFAULT_APP_ICON, DEFAULT_STORE_NAME } from './lib/brandUtils';

const ContactModal = lazy(() => import('./components/ContactModal'));
const LoginModal = lazy(() => import('./components/LoginModal'));
const CartDrawer = lazy(() => import('./components/CartDrawer'));
const CommandSearchModal = lazy(() => import('./components/CommandSearchModal'));
const AiConciergeDrawer = lazy(() => import('./components/AiConciergeDrawer'));

const StoreSite = lazy(() => import('./pages/StoreSite'));
const Cart = lazy(() => import('./pages/Cart'));
const Orders = lazy(() => import('./pages/Orders'));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));
const Profile = lazy(() => import('./pages/Profile'));
const ChangePassword = lazy(() => import('./pages/ChangePassword'));
const Contact = lazy(() => import('./pages/Contact'));
const StoreProfile = lazy(() => import('./pages/StoreProfile'));
const ProductDetail = lazy(() => import('./pages/ProductDetail'));
const VariantDetail = lazy(() => import('./pages/VariantDetail'));
const StoreSearch = lazy(() => import('./pages/StoreSearch'));
const BuyerRequests = lazy(() => import('./pages/BuyerRequests'));
const DeliveryPortal = lazy(() => import('./pages/DeliveryPortal'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const SafetyGuide = lazy(() => import('./pages/SafetyGuide'));
const Watchlist = lazy(() => import('./pages/Watchlist'));
const UsedMarketplace = lazy(() => import('./pages/UsedMarketplace'));

function Header() {
  const { user, userData, isDelivery, isStore, isAdmin, login, cart, unreadCount, settings, getThemeClasses, isDarkMode, toggleDarkMode, openCartDrawer, openSearchPalette, openAiDrawer } = useAppContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [showContactModal, setShowContactModal] = useState(false);

  const handleLogin = async () => {
    await login();
    navigate('/');
  };

  const isIndependentStore = location.pathname.startsWith('/s/') || location.pathname.startsWith('/store-site/');
  const isContactPage = location.pathname === '/contact';
  const cartCount = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);

  return (
    <header className={isIndependentStore ? 'hidden' : isContactPage ? 'hidden md:block sticky top-0 z-50 transition-colors duration-200 print:hidden' : 'sticky top-0 z-50 transition-colors duration-200 print:hidden'}>
      <div className={`border-b relative z-10 h-16 flex items-center transition-colors duration-200 backdrop-blur-xs ${getThemeClasses('headerBg')}`}>
        <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 flex justify-between items-center gap-2 sm:gap-4 md:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <Link to="/" className="flex items-center gap-2 sm:gap-2.5 shrink-0 min-w-0">
            {(() => {
              const logoUrl = settings?.siteIcon || settings?.storeLogo || DEFAULT_APP_ICON;
              const shape = settings?.siteIconShape || 'rounded';
              const bgChoice = settings?.siteIconBg || 'white';
              const sizeChoice = settings?.siteIconSize || 'medium';
              const withBorder = settings?.siteIconBorder !== false && shape !== 'transparent' && bgChoice !== 'transparent';

              const sizeCls = sizeChoice === 'large'
                ? 'h-10 min-w-[40px]'
                : sizeChoice === 'compact'
                  ? 'h-8 min-w-[32px]'
                  : 'h-9 min-w-[36px]';

              const shapeCls = shape === 'circle'
                ? 'rounded-full'
                : shape === 'transparent'
                  ? 'rounded-none'
                  : 'rounded-lg';

              const bgCls = shape === 'transparent' || bgChoice === 'transparent'
                ? 'bg-transparent border-transparent'
                : bgChoice === 'theme'
                  ? `${getThemeClasses('bg')}`
                  : bgChoice === 'dark'
                    ? 'bg-[#111214] text-white'
                    : 'bg-white dark:bg-[#131519] border-[#E5E2DA] dark:border-[#232730]';

              const borderCls = withBorder ? 'border p-1' : 'border-0 p-0';

              return (
                <div className={`relative flex items-center justify-center overflow-hidden ${shapeCls} ${bgCls} ${borderCls}`}>
                  <img
                    src={logoUrl}
                    alt={settings?.storeName || DEFAULT_STORE_NAME}
                    className={`${sizeCls} w-auto max-w-[110px] object-contain`}
                  />
                </div>
              );
            })()}

            <span className="font-display text-sm sm:text-lg font-extrabold tracking-tight truncate max-w-[115px] sm:max-w-none text-[#111214] dark:text-[#F4F4F2]">
              {settings?.storeName || DEFAULT_STORE_NAME}
            </span>
          </Link>

          {/* Zone 2: Clean Typographic Navigation */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold" aria-label="التنقل الرئيسي">
            <Link
              to="/"
              className={`whitespace-nowrap shrink-0 py-1.5 transition-colors border-b-2 ${
                location.pathname === '/'
                  ? `${getThemeClasses('border')} text-[#111214] dark:text-white`
                  : 'border-transparent text-[#5C5B57] dark:text-zinc-400 hover:text-[#111214] dark:hover:text-white'
              }`}
            >
              الرئيسية
            </Link>
            <Link
              to="/search-stores"
              className={`whitespace-nowrap shrink-0 py-1.5 transition-colors border-b-2 ${
                location.pathname.startsWith('/search-stores')
                  ? `${getThemeClasses('border')} text-[#111214] dark:text-white`
                  : 'border-transparent text-[#5C5B57] dark:text-zinc-400 hover:text-[#111214] dark:hover:text-white'
              }`}
            >
              المتاجر
            </Link>
            <Link
              to="/requests"
              className={`whitespace-nowrap shrink-0 py-1.5 flex items-center gap-1.5 transition-colors border-b-2 ${
                location.pathname.startsWith('/requests')
                  ? `${getThemeClasses('border')} text-[#111214] dark:text-white`
                  : 'border-transparent text-[#5C5B57] dark:text-zinc-400 hover:text-[#111214] dark:hover:text-white'
              }`}
            >
              <Gavel className="w-3.5 h-3.5" />
              <span>اطلب تسعيرة</span>
            </Link>
            <Link
              to="/used"
              className={`whitespace-nowrap shrink-0 py-1.5 flex items-center gap-1.5 transition-colors border-b-2 ${
                location.pathname.startsWith('/used')
                  ? `${getThemeClasses('border')} text-[#111214] dark:text-white`
                  : 'border-transparent text-[#5C5B57] dark:text-zinc-400 hover:text-[#111214] dark:hover:text-white'
              }`}
            >
              <Repeat className="w-3.5 h-3.5" />
              <span>المستعمل</span>
            </Link>
            {user && (
              <Link
                to="/orders"
                className={`whitespace-nowrap shrink-0 py-1.5 transition-colors border-b-2 ${
                  location.pathname.startsWith('/orders')
                    ? `${getThemeClasses('border')} text-[#111214] dark:text-white`
                    : 'border-transparent text-[#5C5B57] dark:text-zinc-400 hover:text-[#111214] dark:hover:text-white'
                }`}
              >
                طلباتي
              </Link>
            )}
            <Link
              to="/contact?to=ai_assistant"
              className={`whitespace-nowrap shrink-0 py-1.5 flex items-center gap-1.5 transition-colors border-b-2 ${
                location.pathname === '/contact' && location.search.includes('ai_assistant')
                  ? `${getThemeClasses('border')} text-[#111214] dark:text-white`
                  : 'border-transparent text-[#5C5B57] dark:text-zinc-400 hover:text-[#111214] dark:hover:text-white'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>مساعد المتجر</span>
            </Link>
            {user && (isAdmin || isStore) && (
              <Link
                to="/admin"
                className={`whitespace-nowrap shrink-0 py-1.5 transition-colors border-b-2 ${
                  location.pathname.startsWith('/admin')
                    ? `${getThemeClasses('border')} text-[#111214] dark:text-white`
                    : 'border-transparent text-[#5C5B57] dark:text-zinc-400 hover:text-[#111214] dark:hover:text-white'
                }`}
              >
                لوحة الإدارة
              </Link>
            )}
          </nav>

          {/* Zone 3: Action Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Mobile AI Assistant quick drawer */}
            <button
              type="button"
              onClick={() => openAiDrawer()}
              title={`مستشار ${settings?.storeName || 'متجر محيط'}`}
              className="md:hidden min-h-[40px] flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-xs font-bold border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-[#111214] dark:text-[#F4F4F2] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] transition-colors whitespace-nowrap shrink-0"
            >
              <Bot className="w-4 h-4" />
              <span>المستشار</span>
            </button>

            {/* Delivery Courier Shortcut - Strictly for role === 'delivery' only */}
            {isDelivery && (
              <Link
                to="/delivery"
                title="بوابة التوصيل"
                className={`min-h-[40px] flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap shrink-0 ${getThemeClasses('bg')} ${getThemeClasses('hover')}`}
              >
                <Bike className="w-4 h-4" />
                <span>التوصيل</span>
              </Link>
            )}

            {/* Instant Global Search & Command Palette */}
            <button
              type="button"
              onClick={openSearchPalette}
              title="بحث فوري سريع (Ctrl+K)"
              aria-label="بحث فوري سريع"
              className="h-10 px-2.5 lg:px-3 flex items-center justify-center gap-2 rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-[#111214] dark:text-[#F4F4F2] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] transition-colors shrink-0"
            >
              <Search className="w-4 h-4" />
              <span className="hidden lg:inline text-xs font-bold text-[#5C5B57] dark:text-zinc-400">بحث سريع</span>
              <kbd className="hidden lg:inline-flex items-center px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-[#EFEDE6] dark:bg-[#1C1F26] text-[#5C5B57] dark:text-zinc-400 border border-[#E5E2DA] dark:border-[#232730]" dir="ltr">
                Ctrl+K
              </kbd>
            </button>

            {/* Light / Dark Mode Switch */}
            <button
              type="button"
              onClick={toggleDarkMode}
              title={isDarkMode ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الداكن'}
              aria-label={isDarkMode ? 'التبديل للوضع الفاتح' : 'التبديل للوضع الداكن'}
              className="w-10 h-10 flex items-center justify-center rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-[#111214] dark:text-[#F4F4F2] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] transition-colors shrink-0"
            >
              {isDarkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Desktop Quick Cart Drawer Button */}
            <button
              type="button"
              onClick={openCartDrawer}
              title="عرض سلة المشتريات السريعة"
              aria-label="سلة المشتريات"
              className="hidden sm:flex relative w-10 h-10 items-center justify-center rounded-lg border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-[#111214] dark:text-[#F4F4F2] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26] transition-colors"
            >
              <ShoppingBag className="w-4.5 h-4.5" />
              {cartCount > 0 && (
                <span className={`absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-md flex items-center justify-center text-[10px] font-bold tabular-nums border border-white dark:border-[#0A0B0D] ${getThemeClasses('bg')}`}>
                  {cartCount > 99 ? '99+' : cartCount}
                </span>
              )}
            </button>

            {user ? (
              <div className="flex items-center gap-2">
                <NotificationCenter />
                <Link
                  to="/contact"
                  title="الرسائل"
                  className="hidden sm:flex w-10 h-10 items-center justify-center rounded-lg transition-colors relative border border-[#E5E2DA] dark:border-[#232730] bg-white dark:bg-[#131519] text-[#111214] dark:text-[#F4F4F2] hover:bg-[#EFEDE6] dark:hover:bg-[#1C1F26]"
                >
                  <MessageSquare className="w-4.5 h-4.5" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 bg-rose-600 text-white rounded-md flex items-center justify-center text-[10px] font-bold tabular-nums border border-white dark:border-[#0A0B0D]">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  )}
                </Link>

                <Link
                  to="/profile"
                  title="حسابي"
                  className="hidden sm:flex w-10 h-10 rounded-lg overflow-hidden border border-[#E5E2DA] dark:border-[#232730] bg-[#EFEDE6] dark:bg-[#1C1F26] text-[#111214] dark:text-[#F4F4F2] items-center justify-center transition hover:opacity-90"
                >
                  {userData?.photoURL ? (
                    <img
                      src={userData.photoURL}
                      className="w-full h-full object-cover"
                      alt={userData?.name || 'الحساب'}
                    />
                  ) : (
                    <UserIcon className="w-4.5 h-4.5" />
                  )}
                </Link>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleLogin}
                className={`min-h-[40px] px-3 sm:px-4 py-2 rounded-lg font-bold text-xs whitespace-nowrap shrink-0 transition active:scale-[0.98] ${getThemeClasses('bg')} ${getThemeClasses('hover')}`}
              >
                دخول المنصة
              </button>
            )}
          </div>
        </div>
      </div>

      {showContactModal && (
        <Suspense fallback={null}>
          <ContactModal
            isOpen={showContactModal}
            onClose={() => setShowContactModal(false)}
            title="تواصل مع الإدارة"
            contacts={settings?.adminContacts || []}
            getThemeClasses={getThemeClasses}
          />
        </Suspense>
      )}
    </header>
  );
}

function MainLayout() {
  const {
    settings,
    getThemeClasses,
    isDarkMode,
    isLoginModalOpen,
    closeLoginModal,
    loginModalInitialEmail,
    effectiveTheme,
    isCartDrawerOpen,
    isSearchPaletteOpen,
    openSearchPalette,
    closeSearchPalette,
    isAiDrawerOpen,
  } = useAppContext();
  const location = useLocation();
  const isIndependentStore = location.pathname.startsWith('/s/') || location.pathname.startsWith('/store-site/');
  const [dismissedBanner, setDismissedBanner] = useState<string>(() => {
    try {
      return sessionStorage.getItem('moheet_dismissed_top_banner') || '';
    } catch {
      return '';
    }
  });
  const topBannerText = String(settings?.bannerMessage || '').trim();
  const showTopBanner = Boolean(topBannerText && !isIndependentStore && dismissedBanner !== topBannerText);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isSearchPaletteOpen) {
          closeSearchPalette();
        } else {
          openSearchPalette();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isSearchPaletteOpen, openSearchPalette, closeSearchPalette]);

  // Load optional extra Google Font only if admin configured a non-default font
  useEffect(() => {
    const fontKey = settings?.storeFont || 'tajawal';
    const fontUrlMap: Record<string, string> = {
      almarai: 'https://fonts.googleapis.com/css2?family=Almarai:wght@400;700&display=swap',
      messiri: 'https://fonts.googleapis.com/css2?family=El+Messiri:wght@500;600;700&display=swap',
      changa: 'https://fonts.googleapis.com/css2?family=Changa:wght@500;600;700&display=swap',
      amiri: 'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&display=swap',
    };
    const href = fontUrlMap[fontKey];
    if (!href) return;
    const id = `dynamic-font-${fontKey}`;
    if (!document.getElementById(id)) {
      const linkEl = document.createElement('link');
      linkEl.id = id;
      linkEl.rel = 'stylesheet';
      linkEl.href = href;
      document.head.appendChild(linkEl);
    }
  }, [settings?.storeFont]);

  useEffect(() => {
    const iconUrl = String(settings?.siteIcon || settings?.storeLogo || '').trim();
    const isCustomExternalIcon = Boolean(iconUrl) && iconUrl !== DEFAULT_APP_ICON && !iconUrl.startsWith('/');

    if (isCustomExternalIcon) {
      let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement;
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.getElementsByTagName('head')[0].appendChild(link);
      }
      if (link.href !== iconUrl) link.href = iconUrl;

      let appleIcon = document.querySelector("link[rel~='apple-touch-icon']") as HTMLLinkElement;
      if (!appleIcon) {
        appleIcon = document.createElement('link');
        appleIcon.rel = 'apple-touch-icon';
        document.getElementsByTagName('head')[0].appendChild(appleIcon);
      }
      if (appleIcon.href !== iconUrl) appleIcon.href = iconUrl;
    }

    const customLogo = String(settings?.storeLogo || '').trim();
    if (customLogo && customLogo !== DEFAULT_APP_ICON && !customLogo.startsWith('/')) {
      const rootOrigin = window.location.origin;
      const manifest = {
        id: '/',
        short_name: settings?.shortName || settings?.storeName || DEFAULT_STORE_NAME,
        name: settings?.storeName || DEFAULT_STORE_NAME,
        description: settings?.storeDescription || `منصة ${settings?.storeName || DEFAULT_STORE_NAME} للتجارة والمتاجر الموثوقة`,
        start_url: `${rootOrigin}/`,
        scope: `${rootOrigin}/`,
        display: 'standalone',
        theme_color: '#ffffff',
        background_color: '#ffffff',
        icons: [
          { src: customLogo, sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: customLogo, sizes: '512x512', type: 'image/png', purpose: 'any' }
        ]
      };

      const blob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
      const manifestURL = URL.createObjectURL(blob);
      const manifestLink = document.querySelector("link[rel='manifest']") as HTMLLinkElement;
      if (manifestLink) {
        manifestLink.href = manifestURL;
      }
      return () => URL.revokeObjectURL(manifestURL);
    }
  }, [settings?.siteIcon, settings?.storeLogo, settings?.storeName, settings?.shortName, settings?.storeDescription]);

  useEffect(() => {
    if (!settings) return;
    const currentStoreName = settings?.storeName || 'متجر محيط';
    document.title = currentStoreName;

    const currentUrl = settings?.storePublicUrl || window.location.origin;
    const dynamicDescription = settings?.storeDescription || `منصة ${currentStoreName} للتجارة والمتاجر الموثوقة`;
    const ogImage = settings?.storeLogo && !String(settings.storeLogo).startsWith('data:') ? settings.storeLogo : '';
    const metaTags = [
      { property: 'og:title', content: currentStoreName },
      { property: 'og:description', content: dynamicDescription },
      ...(ogImage ? [{ property: 'og:image', content: ogImage }, { name: 'twitter:image', content: ogImage }] : []),
      { property: 'og:url', content: currentUrl },
      { name: 'description', content: dynamicDescription },
      { name: 'twitter:title', content: currentStoreName },
      { name: 'twitter:description', content: dynamicDescription },
      { name: 'twitter:card', content: 'summary_large_image' },
    ];

    metaTags.forEach(tag => {
      const attr = tag.property ? `property="${tag.property}"` : `name="${tag.name}"`;
      let element = document.querySelector(`meta[${attr}]`);
      if (!element) {
        element = document.createElement('meta');
        if (tag.property) element.setAttribute('property', tag.property);
        if (tag.name) element.setAttribute('name', tag.name);
        document.getElementsByTagName('head')[0].appendChild(element);
      }
      element.setAttribute('content', tag.content);
    });
  }, [settings?.storeName, settings?.storeDescription, settings?.storePublicUrl, settings?.storeLogo]);

  const storeFont = settings?.storeFont || 'tajawal';
  const fontClass = `font-${storeFont}`;
  const searchParams = new URLSearchParams(location.search);
  const isChatSession = location.pathname === '/contact' && (searchParams.has('to') || searchParams.has('userId'));
  const isContactPage = location.pathname === '/contact';

  return (
    <div
      id="app-root"
      data-theme={effectiveTheme}
      className={`${isContactPage ? 'h-screen supports-[height:100dvh]:h-[100dvh] max-h-screen supports-[height:100dvh]:max-h-[100dvh] overflow-hidden' : 'min-h-screen'} flex flex-col transition-colors duration-200 ${getThemeClasses('pageBg')} ${isDarkMode ? 'dark text-[#F4F4F2]' : 'text-[#111214]'} ${fontClass}`}
      dir="rtl"
    >
      {settings?.customCss && (
        <style id="ai-injected-styles" dangerouslySetInnerHTML={{ __html: settings.customCss }} />
      )}

      <Header />
      <AppUpdateBanner />
      {showTopBanner && (
        <div className={`${getThemeClasses('bg')} text-xs font-bold py-1.5 px-4 flex items-center justify-center gap-3 relative`}>
          <p className="text-center line-clamp-1">{topBannerText}</p>
          <button
            type="button"
            onClick={() => {
              setDismissedBanner(topBannerText);
              try { sessionStorage.setItem('moheet_dismissed_top_banner', topBannerText); } catch {}
            }}
            aria-label="إخفاء الشريط"
            className="p-1 rounded hover:bg-black/15 transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
      <DisclaimerModal />
      {isCartDrawerOpen && (
        <Suspense fallback={null}>
          <CartDrawer />
        </Suspense>
      )}
      {isSearchPaletteOpen && (
        <Suspense fallback={null}>
          <CommandSearchModal />
        </Suspense>
      )}
      {isAiDrawerOpen && (
        <Suspense fallback={null}>
          <AiConciergeDrawer />
        </Suspense>
      )}
      <ScrollToTopButton />
      <InstallPrompt />
      {isLoginModalOpen && (
        <Suspense fallback={null}>
          <LoginModal
            isOpen={isLoginModalOpen}
            onClose={closeLoginModal}
            initialEmail={loginModalInitialEmail}
          />
        </Suspense>
      )}
      <main className={`flex-1 w-full ${
        isIndependentStore
          ? ''
          : isChatSession
            ? 'p-0 m-0 overflow-hidden flex flex-col min-h-0 h-full'
            : isContactPage
              ? 'p-0 m-0 pb-16 md:pb-0 overflow-hidden flex flex-col min-h-0'
              : 'pb-20 sm:pb-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8'
      }`}>
        <Suspense fallback={<PageLoadingSkeleton />}>
          <Routes>
            <Route path="/" element={<StoreFront />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/cart" element={<Cart />} />
            <Route path="/orders" element={<Orders />} />
            <Route path="/admin" element={<AdminDashboard />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/change-password" element={<ChangePassword />} />
            <Route path="/product/:productId" element={<ProductDetail />} />
            <Route path="/variant/:productId/:variantId" element={<VariantDetail />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/delivery" element={<DeliveryPortal />} />
            <Route path="/store/:userId" element={<StoreProfile />} />
            <Route path="/s/:slug" element={<StoreSite />} />
            <Route path="/s/:slug/cart" element={<Cart />} />
            <Route path="/s/:slug/orders" element={<Orders />} />
            <Route path="/s/:slug/product/:productId" element={<ProductDetail />} />
            <Route path="/s/:slug/variant/:productId/:variantId" element={<VariantDetail />} />
            <Route path="/store-site/:slug" element={<StoreSite />} />
            <Route path="/store-site/:slug/cart" element={<Cart />} />
            <Route path="/store-site/:slug/orders" element={<Orders />} />
            <Route path="/store-site/:slug/product/:productId" element={<ProductDetail />} />
            <Route path="/store-site/:slug/variant/:productId/:variantId" element={<VariantDetail />} />
            <Route path="/search-stores" element={<StoreSearch />} />
            <Route path="/requests" element={<BuyerRequests />} />
            <Route path="/used" element={<UsedMarketplace />} />
            <Route path="/watchlist" element={<Watchlist />} />
            <Route path="/safety-guide" element={<SafetyGuide />} />
            <Route path="*" element={<StoreFront />} />
          </Routes>
        </Suspense>
      </main>
      <BottomNav />
    </div>
  );
}

export default function App() {
  return (
    <Router>
      <Toaster
        position="top-center"
        gutter={8}
        containerStyle={{ top: 20 }}
        toastOptions={{
          duration: 3200,
          style: {
            borderRadius: '8px',
            background: '#111214',
            color: '#f4f4f2',
            padding: '10px 16px',
            fontWeight: '600',
            fontSize: '13px',
            direction: 'rtl',
            boxShadow: '0 8px 20px rgba(0, 0, 0, 0.16)',
            border: '1px solid #232730',
          },
          success: {
            iconTheme: { primary: '#10b981', secondary: '#fff' },
          },
          error: {
            iconTheme: { primary: '#f43f5e', secondary: '#fff' },
          },
        }}
      />
      <AppProvider>
        <MainLayout />
      </AppProvider>
    </Router>
  );
}
