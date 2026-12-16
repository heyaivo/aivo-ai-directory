export type Theme = 'light' | 'dark';

/** Where the visitor's choice is kept (this browser only). Light is the default. */
export const THEME_KEY = 'aivo.theme';

/** Browser bar colour for each theme (matches --bg). */
export const THEME_COLORS: Record<Theme, string> = { light: '#f6f5f1', dark: '#0b0b0d' };

/**
 * Runs in <head> before the page paints, so a visitor who chose dark never sees a light flash.
 * It also adds the tag that colours the phone's browser bar (the admin area is always dark).
 * That tag is made here, not by React or Next.js: they would put back their own copy on the
 * first load or on every page change, undoing a dark choice.
 */
export const THEME_SCRIPT = `(function(){var d=false;try{d=localStorage.getItem('${THEME_KEY}')==='dark'}catch(e){}if(d)document.documentElement.setAttribute('data-theme','dark');var m=document.createElement('meta');m.name='theme-color';m.content=d||/^\\/admin(\\/|$)/.test(location.pathname)?'${THEME_COLORS.dark}':'${THEME_COLORS.light}';document.head.appendChild(m)})()`;
