export const languages = {
  en:'English', es:'Español', fr:'Français', pt:'Português', de:'Deutsch',
  ru:'Русский', zh:'简体中文', ja:'日本語', ko:'한국어', ar:'العربية'
};
const codes = Object.keys(languages);
export function readLanguage(storage) {
  try {
    const code = storage.getItem('splashrush.language');
    if (codes.includes(code)) return code;
  } catch {}
  return 'en';
}
function initialLanguage(){
  try { return typeof window==='undefined'?'en':readLanguage(window.localStorage); } catch { return 'en'; }
}
export const lang = initialLanguage();
const index = codes.indexOf(lang);
// Keep the order above for inline messages, including the English fallback.
export function t(...messages) { return messages[index] || messages[0]; }
