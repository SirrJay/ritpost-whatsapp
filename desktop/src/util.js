'use strict';

const PLATFORMS = {
  whatsapp: { name: 'WhatsApp', home: 'https://web.whatsapp.com/', hosts: /(^|\.)whatsapp\.(com|net)$/i },
  facebook: { name: 'Facebook', home: 'https://www.facebook.com/', hosts: /(^|\.)(facebook\.com|fb\.com|fbcdn\.net|messenger\.com)$/i },
  instagram: { name: 'Instagram', home: 'https://www.instagram.com/', hosts: /(^|\.)(instagram\.com|cdninstagram\.com)$/i },
  x: { name: 'X', home: 'https://x.com/home', hosts: /(^|\.)(x\.com|twitter\.com|twimg\.com)$/i },
};

function hostOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return '';
  }
}

function platformOf(url) {
  const h = hostOf(url);
  if (!h) return null;
  for (const [k, p] of Object.entries(PLATFORMS)) if (p.hosts.test(h)) return k;
  return null;
}

/** Sign-in pages that open as pop-ups (Google, Apple, Facebook login for Instagram…). */
function isAuthUrl(url) {
  const h = hostOf(url);
  return /(^|\.)(accounts\.google\.com|appleid\.apple\.com|login\.live\.com|api\.twitter\.com|api\.x\.com)$/i.test(h) || /\/(oauth|login|dialog\/oauth|i\/flow\/login)/i.test(url);
}

/** Chrome match patterns: "https://*.facebook.com/*", "<all_urls>", "*://x.com/*". */
function matchesPattern(pattern, url) {
  if (!url) return false;
  if (pattern === '<all_urls>') return /^(https?|file|ftp):/i.test(url);
  const m = /^(\*|https?|file|ftp):\/\/([^/]*)(\/.*)$/i.exec(pattern);
  if (!m) return false;
  let u;
  try {
    u = new URL(url);
  } catch {
    return false;
  }
  const scheme = u.protocol.slice(0, -1);
  if (m[1] === '*' ? !/^https?$/.test(scheme) : m[1].toLowerCase() !== scheme) return false;
  const host = m[2].toLowerCase();
  const h = u.hostname.toLowerCase();
  if (host !== '*') {
    if (host.startsWith('*.')) {
      const base = host.slice(2);
      if (h !== base && !h.endsWith(`.${base}`)) return false;
    } else if (h !== host) return false;
  }
  const re = new RegExp(`^${m[3].replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
  return re.test(u.pathname + u.search);
}

/** A plain Chrome user agent (without "Electron" or the app name), so sites treat RitPost like Chrome. */
function cleanUserAgent(ua) {
  return String(ua || '')
    .replace(/\s?Electron\/\S+/i, '')
    .replace(/\s?ritpost(-desktop)?\/\S+/i, '')
    .replace(/\s?RitPost\/\S+/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

module.exports = { PLATFORMS, platformOf, matchesPattern, cleanUserAgent, isAuthUrl, hostOf };
