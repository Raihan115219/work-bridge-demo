/* Language: Hindi (default) or English.
   The interface is written in English. Hindi comes from the Google Translate
   website widget, which translates the page in the browser and keeps
   translating whatever the app renders next. The choice is kept in
   localStorage; Google Translate itself reads it from the "googtrans" cookie. */
(function () {
  const WB = window.WB;
  const KEY = 'workbridge.lang';
  const DEFAULT = 'hi';
  const LANGS = [['hi', 'हिन्दी', 'हि'], ['en', 'English', 'EN']];

  function current() {
    try { const v = localStorage.getItem(KEY); if (v === 'hi' || v === 'en') return v; } catch (e) { /* ignore */ }
    return DEFAULT;
  }

  /* Google Translate may store its cookie on the host or on the parent domain,
     so English clears both. */
  function writeCookie(lang) {
    const host = location.hostname;
    const domains = [''];
    if (host) domains.push(`; domain=${host}`);
    if (host.split('.').length > 2) domains.push(`; domain=.${host.split('.').slice(-2).join('.')}`);
    domains.forEach((d) => {
      document.cookie = lang === 'en'
        ? `googtrans=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT${d}`
        : `googtrans=/en/${lang}; path=/${d}`;
    });
  }

  const translated = () => /translated-(ltr|rtl)/.test(document.documentElement.className);

  // Selecting the language in Google's (hidden) dropdown translates in place.
  function selectInWidget(lang, tries) {
    const combo = document.querySelector('select.goog-te-combo');
    if (combo && combo.options.length > 1) {
      if (combo.value !== lang || !translated()) {
        combo.value = lang;
        combo.dispatchEvent(new Event('change'));
      }
      return;
    }
    if (tries > 0) setTimeout(() => selectInWidget(lang, tries - 1), 150);
  }

  function set(lang) {
    if (lang === current() && (lang === 'en' || translated())) return;
    try { localStorage.setItem(KEY, lang); } catch (e) { /* ignore */ }
    writeCookie(lang);
    if (lang === 'en') { location.reload(); return; } // Google Translate only restores the original on reload.
    selectInWidget(lang, 40);
    if (WB.refresh) WB.refresh(); // redraw the switcher state
  }

  /* Segmented switcher. `tone` is "brand" inside the app or "ink" on the public page. */
  function switcher(opts = {}) {
    const lang = current();
    const on = opts.tone === 'ink' ? 'bg-ink text-white' : 'bg-brand-600 text-white';
    const size = opts.large ? 'min-h-[40px] px-4 text-sm' : 'min-h-[32px] px-2.5 text-xs';
    return `<div class="notranslate inline-flex items-center rounded-full border border-slate-200 bg-white p-0.5 shrink-0 ${opts.cls || ''}" translate="no" role="group" aria-label="Language / भाषा">
      ${LANGS.map(([code, name, short]) => `<button type="button" data-action="set-lang" data-lang="${code}" lang="${code}" aria-pressed="${code === lang}" title="${name}" class="rounded-full font-bold transition-colors ${size} ${code === lang ? on : 'text-slate-600 hover:bg-slate-100'}">${opts.large ? name : short}</button>`).join('')}
    </div>`;
  }

  WB.action('set-lang', (el) => set(el.dataset.lang));
  WB.i18n = { current, set, switcher };

  /* ---------- boot ---------- */
  const lang = current();
  writeCookie(lang);

  // Hide the untranslated first paint briefly so Hindi users do not see English flash by.
  if (lang !== 'en') {
    document.documentElement.classList.add('wb-translating');
    const reveal = () => document.documentElement.classList.remove('wb-translating');
    const started = Date.now();
    (function wait() { if (translated() || Date.now() - started > 2500) reveal(); else setTimeout(wait, 60); }());
  }

  const holder = document.createElement('div');
  holder.id = 'google_translate_element';
  holder.setAttribute('aria-hidden', 'true');
  document.body.appendChild(holder);

  window.WB_googleTranslateInit = function () {
    /* global google */
    new google.translate.TranslateElement({ pageLanguage: 'en', includedLanguages: 'hi,en', autoDisplay: false }, 'google_translate_element');
    if (current() !== 'en') selectInWidget(current(), 40);
  };
  const script = document.createElement('script');
  script.src = 'https://translate.google.com/translate_a/element.js?cb=WB_googleTranslateInit';
  script.async = true;
  script.onerror = () => document.documentElement.classList.remove('wb-translating');
  document.head.appendChild(script);
}());
