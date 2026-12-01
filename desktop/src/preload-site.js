'use strict';
/*
 * Preload for WhatsApp Web, Facebook, Instagram and X tabs (remote sites: sandboxed, context-isolated).
 *
 * RitPost's content scripts run in their own isolated world (like Chrome's), which gets a small bridge
 * to the app and the chrome.* layer. The sites themselves never see any of it.
 */
const { ipcRenderer, contextBridge, webFrame } = require('electron');

const WORLD = 1001;
const boot = ipcRenderer.sendSync('rp:site-boot', location.href);

if (boot) {
  const callbacks = [];
  ipcRenderer.on('rp:event', (_e, type, data) => {
    if (type === 'runtime.message' && !callbacks.length) {
      // Nothing listening here yet (content script not loaded): say so straight away.
      ipcRenderer.invoke('rp:api', 'runtime.reply', data.reqId, { handled: false });
      return;
    }
    for (const cb of callbacks) {
      try {
        cb(type, data);
      } catch {
        /* the page was navigating */
      }
    }
  });

  contextBridge.exposeInIsolatedWorld(WORLD, '__rpTransport', {
    invoke: (method, ...args) => ipcRenderer.invoke('rp:api', method, ...args),
    on: (fn) => {
      callbacks.push(fn);
    },
  });

  webFrame.setIsolatedWorldInfo(WORLD, {
    name: 'RitPost',
    securityOrigin: location.origin,
    csp: "script-src 'self' 'unsafe-eval' 'unsafe-inline' blob: data:; object-src 'none'",
  });
  webFrame.executeJavaScriptInIsolatedWorld(WORLD, [{ code: `${boot.shim}\n;window.chrome = __rpMakeChrome(__rpTransport, ${JSON.stringify(boot.ctx)});`, url: 'rp://app/__desktop/chrome-shim.js' }]);

  // Scripts that must run before the page's own code (document_start, page world).
  for (const s of boot.start || []) webFrame.executeJavaScript(s.code).catch(() => {});
}
