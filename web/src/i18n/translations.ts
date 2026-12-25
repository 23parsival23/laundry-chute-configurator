/** Offline-first i18n dictionary for the 8 major world languages (zero external deps). */

export type SupportedLocale = 'en' | 'de' | 'es' | 'fr' | 'zh' | 'ar' | 'hi' | 'pt';

export interface LocaleOption {
  readonly code: SupportedLocale;
  readonly label: string;
  readonly dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LOCALES: readonly LocaleOption[] = [
  { code: 'en', label: 'English', dir: 'ltr' },
  { code: 'de', label: 'Deutsch', dir: 'ltr' },
  { code: 'es', label: 'Español', dir: 'ltr' },
  { code: 'fr', label: 'Français', dir: 'ltr' },
  { code: 'zh', label: '中文 (简体)', dir: 'ltr' },
  { code: 'ar', label: 'العربية', dir: 'rtl' },
  { code: 'hi', label: 'हिन्दी', dir: 'ltr' },
  { code: 'pt', label: 'Português', dir: 'ltr' },
];

export interface UiStrings {
  readonly appTitle: string;
  readonly subtitle: string;
  readonly languageLabel: string;
  readonly pipeGroup: string;
  readonly clampGroup: string;
  readonly counterweightGroup: string;
  readonly checkUpdates: string;
  readonly updateOfflineHint: string;
  readonly dropLaundry: string;
  readonly exportGroup: string;
  readonly fullBom: string;
  readonly purchasedBom: string;
  readonly drawingsLabel: string;
}

export const TRANSLATIONS: Readonly<Record<SupportedLocale, UiStrings>> = {
  en: {
    appTitle: 'Laundry Chute Flap V5',
    subtitle: '100% Offline WebGL2 Configurator · 3D Simulation',
    languageLabel: 'Language',
    pipeGroup: 'Pipe & Sleeve',
    clampGroup: 'Clamping Flange (rotatable)',
    counterweightGroup: 'Counterweight & Bumper',
    checkUpdates: 'Check for updates',
    updateOfflineHint: 'Current version v0.1.2 · Offline-first (no auto network calls)',
    dropLaundry: '▼ Drop laundry',
    exportGroup: 'Export (100% Local · 3MF with modifiers)',
    fullBom: 'Full BOM',
    purchasedBom: 'Purchased Parts BOM',
    drawingsLabel: 'Drawings + Norm Parts (ISO A3)',
  },
  de: {
    appTitle: 'Wäscheschachtklappe V5',
    subtitle: '100 % Offline WebGL2-Konfigurator · 3D-Simulation',
    languageLabel: 'Sprache',
    pipeGroup: 'Rohr & Tülle',
    clampGroup: 'Klemmflansch (rotierbar)',
    counterweightGroup: 'Gegengewicht & Dämpfer',
    checkUpdates: 'Auf Updates prüfen',
    updateOfflineHint: 'Aktuelle Version v0.1.2 · Offline-Modus (kein Auto-Netzwerkzugriff)',
    dropLaundry: '▼ Wäsche einwerfen',
    exportGroup: 'Export (100 % Lokal · 3MF mit Modifiern)',
    fullBom: 'Gesamt-BOM',
    purchasedBom: 'Zukaufteile-BOM',
    drawingsLabel: 'Zeichnungen + Normteile (DIN A3)',
  },
  es: {
    appTitle: 'Compuerta de Ropa V5',
    subtitle: 'Configurador WebGL2 100 % Offline · Simulación 3D',
    languageLabel: 'Idioma',
    pipeGroup: 'Tubo y Manguito',
    clampGroup: 'Brida de Sujeción (giratoria)',
    counterweightGroup: 'Contrapeso y Tope',
    checkUpdates: 'Buscar actualizaciones',
    updateOfflineHint: 'Versión actual v0.1.2 · Modo offline',
    dropLaundry: '▼ Soltar ropa',
    exportGroup: 'Exportar (100 % Local · 3MF con modificadores)',
    fullBom: 'BOM completa',
    purchasedBom: 'BOM piezas compradas',
    drawingsLabel: 'Planos + Normativas (A3)',
  },
  fr: {
    appTitle: 'Trappe à Linge V5',
    subtitle: 'Configurateur WebGL2 100 % Hors ligne · Simulation 3D',
    languageLabel: 'Langue',
    pipeGroup: 'Tuyau & Manchon',
    clampGroup: 'Bride de Serrage (orientable)',
    counterweightGroup: 'Contrepoids & Butée',
    checkUpdates: 'Vérifier les mises à jour',
    updateOfflineHint: 'Version actuelle v0.1.2 · Hors ligne',
    dropLaundry: '▼ Lâcher du linge',
    exportGroup: 'Exporter (100 % Local · 3MF avec modificateurs)',
    fullBom: 'Nomenclature complète',
    purchasedBom: 'Pièces achetées',
    drawingsLabel: 'Plans + Pièces normées (A3)',
  },
  zh: {
    appTitle: '洗衣通道翻板 V5',
    subtitle: '100% 离线 WebGL2 配置器 · 3D 模拟',
    languageLabel: '语言',
    pipeGroup: '管道与套筒',
    clampGroup: '夹紧法兰（可旋转）',
    counterweightGroup: '配重与缓冲垫',
    checkUpdates: '检查更新',
    updateOfflineHint: '当前版本 v0.1.2 · 离线模式',
    dropLaundry: '▼ 投入衣物',
    exportGroup: '导出（本地 · 含切片修改器 3MF）',
    fullBom: '完整物料清单',
    purchasedBom: '外购件清单',
    drawingsLabel: '工程图 + 标准件 (A3)',
  },
  ar: {
    appTitle: 'بوابة مسقط الغسيل V5',
    subtitle: 'مُكوِّن WebGL2 يعمل بدون إنترنت · محاكاة ثلاثية الأبعاد',
    languageLabel: 'اللغة',
    pipeGroup: 'الأنبوب والجلبة',
    clampGroup: 'شفة التثبيت (قابلة للدوران)',
    counterweightGroup: 'ثقل الموازنة والمصد',
    checkUpdates: 'التحقق من التحديثات',
    updateOfflineHint: 'الإصدار الحالي v0.1.2 · وضع عدم الاتصال',
    dropLaundry: '▼ إسقاط الغسيل',
    exportGroup: 'تصدير (محلي 100٪ · 3MF)',
    fullBom: 'قائمة المواد الكاملة',
    purchasedBom: 'قائمة القطع المشتراة',
    drawingsLabel: 'الرسومات + القطع القياسية (A3)',
  },
  hi: {
    appTitle: 'लॉन्ड्री शूट फ्लैप V5',
    subtitle: '100% ऑफ़लाइन WebGL2 कॉन्फ़िगरेटर · 3D सिमुलेशन',
    languageLabel: 'भाषा',
    pipeGroup: 'पाइप और स्लीव',
    clampGroup: 'क्लैम्पिंग फ्लैंज (घुमाने योग्य)',
    counterweightGroup: 'काउंटरवेट और बम्पर',
    checkUpdates: 'अपडेट जांचें',
    updateOfflineHint: 'वर्तमान संस्करण v0.1.2 · ऑफ़लाइन मोड',
    dropLaundry: '▼ कपड़े गिराएं',
    exportGroup: 'निर्यात (100% स्थानीय · 3MF)',
    fullBom: 'पूर्ण सामग्री सूची (BOM)',
    purchasedBom: 'खरीदे गए पुर्जे (BOM)',
    drawingsLabel: 'ड्राइंग + मानक पुर्जे (A3)',
  },
  pt: {
    appTitle: 'Portinhola de Roupa V5',
    subtitle: 'Configurador WebGL2 100% Offline · Simulação 3D',
    languageLabel: 'Idioma',
    pipeGroup: 'Tubo e Luva',
    clampGroup: 'Flange de Aperto (giratório)',
    counterweightGroup: 'Contrapeso e Batente',
    checkUpdates: 'Verificar atualizações',
    updateOfflineHint: 'Versão atual v0.1.2 · Modo offline',
    dropLaundry: '▼ Soltar roupa',
    exportGroup: 'Exportar (100% Local · 3MF com modificadores)',
    fullBom: 'BOM completa',
    purchasedBom: 'BOM peças compradas',
    drawingsLabel: 'Desenhos + Peças norm. (A3)',
  },
};
