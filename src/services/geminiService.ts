import {
  runStandaloneStoreAi,
  normalizeArabic,
  type AssistantProduct,
  type AssistantPromoHint,
  type AssistantAction,
  type AssistantComparisonRow,
  type AssistantStatItem
} from './storeAiEngine';
import { tryApiJson } from '../lib/directAuthFallback';

export type {
  AssistantProduct,
  AssistantPromoHint,
  AssistantAction,
  AssistantComparisonRow,
  AssistantStatItem
};

/**
 * Frontend client service for Moheet Store AI Assistant (Gemini)
 * Communicates with server-side proxy route /api/ai/assistant
 * and falls back directly to Google Gemini REST API when a store geminiApiKey
 * is configured (e.g. inside standalone APK) before falling back to local engine.
 */

export interface AssistantResponse {
  success: boolean;
  reply: string;
  products: AssistantProduct[];
  suggestedQuestions?: string[];
  actions?: AssistantAction[];
  comparisonRows?: AssistantComparisonRow[];
  promoHints?: AssistantPromoHint[];
  statsHighlight?: AssistantStatItem[];
  provider?: string;
}

const ALLOWED_ACTION_ROUTES = new Set([
  '/cart',
  '/orders',
  '/requests',
  '/watchlist',
  '/search-stores',
  '/safety-guide',
  '/contact?to=admin',
  '/delivery',
  '/'
]);

export async function testGeminiKeyDirectClient(
  apiKey: string
): Promise<{ success: boolean; message: string; model?: string }> {
  const cleanKey = String(apiKey || '').trim();
  if (!cleanKey) {
    return {
      success: false,
      message: 'لم يتم العثور على مفتاح Gemini API. يرجى إدخال المفتاح أولاً.'
    };
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cleanKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: 'مرحباً، أجب بكلمة واحدة: متصل' }] }]
        })
      }
    );

    const data = await res.json().catch(() => null);
    if (res.ok && data?.candidates?.[0]) {
      return {
        success: true,
        message: 'تم الاتصال بنموذج Google Gemini (gemini-2.5-flash) بنجاح! المستشار الذكي جاهز للعمل.',
        model: 'gemini-2.5-flash'
      };
    }

    const rawMsg = String(data?.error?.message || `HTTP ${res.status}`);
    if (/API_KEY_INVALID|API key not valid/i.test(rawMsg)) {
      return {
        success: false,
        message: 'مفتاح Gemini API غير صالح. يرجى التأكد من نسخ المفتاح بالكامل من Google AI Studio.'
      };
    }
    if (/quota|RESOURCE_EXHAUSTED|429/i.test(rawMsg)) {
      return {
        success: false,
        message: 'تم تجاوز حد الاستخدام المجاني لمفتاح Gemini حالياً. يرجى المحاولة لاحقاً.'
      };
    }
    return {
      success: false,
      message: `فشل الاتصال بـ Gemini: ${rawMsg}`
    };
  } catch (err: any) {
    return {
      success: false,
      message: `تعذر الاتصال بخادم Google Gemini: ${err?.message || 'تحقق من اتصالك بالإنترنت'}`
    };
  }
}

async function askGeminiDirectClient(params: {
  apiKey: string;
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  catalogProducts?: AssistantProduct[];
  storeSettings?: any;
  activePromos?: AssistantPromoHint[];
  categories?: Array<{ name: string; slug?: string }>;
}): Promise<AssistantResponse | null> {
  const cleanKey = String(params.apiKey || '').trim();
  if (!cleanKey) return null;

  const catalogProducts = params.catalogProducts || [];
  const activePromos = params.activePromos || [];
  const categories = params.categories || [];
  const storeName = params.storeSettings?.storeName || 'متجر محيط';
  const storeDesc =
    params.storeSettings?.storeDescription ||
    'سوق مركزي رقمي في اليمن يجمع المنتجات والماركات العالمية مع خدمات الحجز المسبق';

  const normMsg = normalizeArabic(params.message);
  const queryTokens = normMsg.split(/\s+/).filter((t) => t.length > 1);
  const sortedProducts = [...catalogProducts]
    .sort((a, b) => {
      const aHay = normalizeArabic(`${a.title || ''} ${a.category || ''} ${a.ownerName || ''} ${a.description || ''}`);
      const bHay = normalizeArabic(`${b.title || ''} ${b.category || ''} ${b.ownerName || ''} ${b.description || ''}`);
      const aMatches = queryTokens.filter((t) => aHay.includes(t)).length + (a.ownerVerified ? 0.5 : 0);
      const bMatches = queryTokens.filter((t) => bHay.includes(t)).length + (b.ownerVerified ? 0.5 : 0);
      return bMatches - aMatches;
    })
    .slice(0, 30);

  const catalogSnippet = sortedProducts
    .map((p) => {
      const stockStr = p.stock === null || p.stock === undefined ? 'متوفر' : `مخزون:${p.stock}`;
      const delivStr = p.noDelivery
        ? 'استلام من المتجر فقط'
        : Number(p.deliveryFee || 0) === 0
          ? 'توصيل مجاني'
          : `توصيل:${p.deliveryFee} ر.ي`;
      return `[ID: ${p.id}] ${p.title} | السعر:${p.price} ر.ي | القسم:${p.category || 'عام'} | المتجر:${p.ownerName || '-'} | ${delivStr} | ${stockStr}`;
    })
    .join('\n');

  const promoSnippet =
    activePromos.length > 0
      ? activePromos
          .slice(0, 8)
          .map((c) => `كود: ${c.code} (${c.discountType === 'percent' ? `${c.discountValue}%` : `${c.discountValue} ر.ي`})`)
          .join(' | ')
      : 'لا توجد كوبونات عامة نشطة حالياً';

  const categorySnippet =
    categories.length > 0
      ? categories.map((c) => c.name).filter(Boolean).join('، ')
      : Array.from(new Set(catalogProducts.map((p) => p.category).filter(Boolean))).join('، ');

  const systemInstruction = `
أنت "مستشار ${storeName} الذكي" الرسمي، مدعوم بتقنية Gemini من Google.
- اسم المنصة: ${storeName} — ${storeDesc}
- الأقسام: ${categorySnippet || 'متنوعة'}
- الكوبونات: ${promoSnippet}
- التزم بشؤون التسوق والمنتجات في ${storeName} فقط، وأعد JSON بالصيغة:
{"reply": "...", "matchedProductIds": ["..."], "suggestedQuestions": ["..."], "wantsComparison": false, "includePromos": false, "actions": [{"label": "...", "route": "/cart"}]}
المسارات المسموحة: /cart, /orders, /requests, /watchlist, /search-stores, /safety-guide, /contact?to=admin, /delivery.

الكتالوج (${catalogProducts.length} منتج):
${catalogSnippet || 'لا توجد منتجات حالياً'}
`.trim();

  const rawTurns: Array<{ role: 'user' | 'model'; text: string }> = [];
  for (const h of (params.history || []).slice(-6)) {
    const txt = String(h?.text || '').trim();
    if (!txt) continue;
    rawTurns.push({ role: h.role === 'assistant' ? 'model' : 'user', text: txt });
  }
  while (rawTurns.length > 0 && rawTurns[0].role === 'model') rawTurns.shift();
  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
  for (const turn of rawTurns) {
    const last = contents[contents.length - 1];
    if (last && last.role === turn.role) {
      last.parts[0].text = `${last.parts[0].text}\n${turn.text}`;
    } else {
      contents.push({ role: turn.role, parts: [{ text: turn.text }] });
    }
  }
  if (contents.length > 0 && contents[contents.length - 1].role === 'user') {
    contents.pop();
  }
  contents.push({ role: 'user', parts: [{ text: params.message.trim() }] });

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 20000);
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(cleanKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: {
            responseMimeType: 'application/json'
          }
        }),
        signal: controller.signal
      }
    );
    window.clearTimeout(timeoutId);
    if (!res.ok) return null;

    const data = await res.json().catch(() => null);
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    if (!rawText) return null;

    let parsed: any = null;
    try {
      parsed = JSON.parse(rawText.trim());
    } catch {
      const match = rawText.match(/\{[\s\S]*\}/);
      if (match) parsed = JSON.parse(match[0]);
    }
    if (!parsed?.reply) return null;

    const matchedIds: string[] = Array.isArray(parsed.matchedProductIds) ? parsed.matchedProductIds : [];
    const matchedProducts = catalogProducts.filter((p) => matchedIds.includes(p.id));
    const standaloneHint = runStandaloneStoreAi(params.message, catalogProducts, params.storeSettings, {
      history: params.history,
      activePromos,
      categories
    });
    const finalProducts = matchedProducts.length > 0 ? matchedProducts : standaloneHint.products;

    const safeActions: AssistantAction[] | undefined = Array.isArray(parsed.actions)
      ? parsed.actions
          .filter(
            (a: any) =>
              a?.label &&
              a?.route &&
              (ALLOWED_ACTION_ROUTES.has(a.route) || String(a.route).startsWith('/product/'))
          )
          .slice(0, 2)
          .map((a: any, idx: number) => ({
            label: String(a.label).trim(),
            route: String(a.route).trim(),
            kind: idx === 0 ? ('primary' as const) : ('secondary' as const)
          }))
      : standaloneHint.actions;

    return {
      success: true,
      reply: String(parsed.reply).trim(),
      products: finalProducts.slice(0, 6),
      suggestedQuestions:
        Array.isArray(parsed.suggestedQuestions) && parsed.suggestedQuestions.length > 0
          ? parsed.suggestedQuestions.slice(0, 3)
          : standaloneHint.suggestedQuestions,
      actions: safeActions && safeActions.length > 0 ? safeActions : undefined,
      comparisonRows:
        (parsed.wantsComparison || standaloneHint.comparisonRows) && finalProducts.length >= 2
          ? standaloneHint.comparisonRows
          : undefined,
      promoHints:
        (parsed.includePromos || standaloneHint.promoHints) && activePromos.length > 0
          ? activePromos.slice(0, 5)
          : undefined,
      statsHighlight: standaloneHint.statsHighlight,
      provider: 'gemini'
    };
  } catch {
    window.clearTimeout(timeoutId);
    return null;
  }
}

export async function askStoreAssistant(params: {
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  catalogProducts?: AssistantProduct[];
  storeSettings?: any;
  activePromos?: AssistantPromoHint[];
  categories?: Array<{ name: string; slug?: string }>;
}): Promise<AssistantResponse> {
  const attempt = await tryApiJson(
    '/api/ai/assistant',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(params)
    },
    params.storeSettings
  );

  if (attempt.available && attempt.ok && attempt.data?.reply) {
    const apiData = attempt.data as AssistantResponse;
    if (apiData.provider === 'gemini' || !params.storeSettings?.geminiApiKey) {
      return apiData;
    }
  }

  const customKey = String(params.storeSettings?.geminiApiKey || '').trim();
  if (customKey) {
    const directGemini = await askGeminiDirectClient({
      apiKey: customKey,
      ...params
    });
    if (directGemini) {
      return directGemini;
    }
  }

  const standaloneResult = runStandaloneStoreAi(
    params.message,
    params.catalogProducts || [],
    params.storeSettings,
    {
      history: params.history,
      activePromos: params.activePromos,
      categories: params.categories
    }
  );

  return {
    success: true,
    reply: standaloneResult.reply,
    products: standaloneResult.products,
    suggestedQuestions: standaloneResult.suggestedQuestions,
    actions: standaloneResult.actions,
    comparisonRows: standaloneResult.comparisonRows,
    promoHints: standaloneResult.promoHints,
    statsHighlight: standaloneResult.statsHighlight,
    provider: 'standalone_store_ai'
  };
}

export const aiSystem = {
  async generateLogicUpdate(_prompt: string, _currentAppConfig: any) {
    return {};
  }
};
