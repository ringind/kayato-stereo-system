'use strict';
/* Two languages for everything around the units: menus, hints, tooltips, settings and the manual. The printing on the
   fronts (PLAY, TUNING, displays …) stays English in both. The code holds the English text; js/i18n-de.js maps it to
   German. Choice under ⚙ Settings → Language: automatic (the Mac's first preferred language), English or Deutsch. */
const I18n = {
  DE: {}, // English → German, filled by js/i18n-de.js
  EN: null, // German → English, built on first use (to switch a translated page back)
  cur: null,
  pref() { try { const v = JSON.parse(localStorage.getItem('kayato.lang')); return v === 'en' || v === 'de' ? v : 'auto'; } catch (e) { return 'auto'; } },
  sys() { const l = (navigator.languages && navigator.languages[0]) || navigator.language || ''; return /^de\b/i.test(l) ? 'de' : 'en'; },
  get lang() { return this.cur || (this.cur = this.pref() === 'auto' ? this.sys() : this.pref()); },
  // text in the current language; {name} placeholders are filled from v
  t(s, v) {
    let r = this.lang === 'de' && this.DE[s] != null ? this.DE[s] : s;
    if (v) r = r.replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? v[k] : m));
    return r;
  },
  // one / many: _t.n(3, '{n} track', '{n} tracks')
  n(k, one, many, v) { return this.t(k === 1 ? one : many, { n: k, ...v }); },
  set(p) {
    try { localStorage.setItem('kayato.lang', JSON.stringify(p)); } catch (e) {}
    this.changed();
  },
  changed() {
    this.cur = null; this.apply();
    if (window.kayato && window.kayato.setLang) window.kayato.setLang(this.lang);
    window.dispatchEvent(new Event('langchange'));
  },
  // the static page: tooltips, labels and marked texts, both ways (the HTML is English)
  ATTR: ['title', 'aria-label', 'placeholder'],
  apply(root = document) {
    document.documentElement.lang = this.lang;
    if (!this.EN) { this.EN = {}; for (const [k, v] of Object.entries(this.DE)) this.EN[v] = k; }
    const to = s => (this.lang === 'de' ? this.DE[s] : this.EN[s]);
    for (const el of root.querySelectorAll('[title], [aria-label], [placeholder]')) {
      for (const a of this.ATTR) { const s = el.getAttribute(a); if (s && to(s)) el.setAttribute(a, to(s)); }
    }
    for (const el of root.querySelectorAll('[data-t]')) { const s = el.textContent; if (to(s)) el.textContent = to(s); }
  }
};
const _t = (s, v) => I18n.t(s, v);
_t.n = (k, one, many, v) => I18n.n(k, one, many, v);
// another window of the app changed the language
window.addEventListener('storage', e => { if (e.key === 'kayato.lang') I18n.changed(); });
