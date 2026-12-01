/*
 * RitPost Desktop — the chrome.* APIs RitPost's extension code uses, rebuilt on top of Electron IPC.
 * The same source runs in the panel, the background page, the Studio editor and (as an injected
 * script) in the isolated world next to WhatsApp, Facebook, Instagram and X.
 *
 * transport = { invoke(method, ...args) → Promise, on(fn(type, data)) }
 * ctx       = { kind: 'panel' | 'bg' | 'editor' | 'content', windowId, tabId, manifest, base, icons }
 */
(function (root) {
  function makeChrome(transport, ctx) {
    const listeners = {};
    const event = (name) => {
      const set = (listeners[name] = listeners[name] || new Set());
      return { addListener: (fn) => set.add(fn), removeListener: (fn) => set.delete(fn), hasListener: (fn) => set.has(fn), hasListeners: () => set.size > 0 };
    };
    const emit = (name, ...args) => {
      for (const fn of [...(listeners[name] || [])]) {
        try {
          fn(...args);
        } catch (e) {
          console.error(`[RitPost] ${name} listener failed`, e);
        }
      }
    };
    /** Promise API, plus the old callback style when the last argument is a function. */
    const api = (method, map) => (...args) => {
      const cb = typeof args[args.length - 1] === 'function' ? args.pop() : null;
      const p = transport.invoke(method, ...(map ? map(...args) : args));
      if (cb) p.then((r) => cb(r), () => cb(undefined));
      return p;
    };
    const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

    // Runtime messages: run every onMessage listener; the first one to answer wins (Chrome's rule).
    async function deliver(msg, sender) {
      const fns = [...(listeners['runtime.onMessage'] || [])];
      if (!fns.length) return { handled: false };
      return new Promise((resolve) => {
        let done = false;
        let waiting = 0;
        const reply = (response) => {
          if (done) return;
          done = true;
          resolve({ handled: true, response: clone(response) });
        };
        for (const fn of fns) {
          let r;
          try {
            r = fn(msg, sender, reply);
          } catch (e) {
            console.error('[RitPost] onMessage listener failed', e);
          }
          if (r === true) waiting++;
          else if (r && typeof r.then === 'function') {
            waiting++;
            r.then(reply, () => reply(undefined));
          }
        }
        if (!waiting && !done) resolve({ handled: false });
      });
    }

    transport.on((type, data) => {
      switch (type) {
        case 'storage.changed':
          emit('storage.onChanged', data, 'local');
          break;
        case 'runtime.message':
          // Say "received" at once when someone is listening, so slow answers aren't mistaken for no answer.
          if ((listeners['runtime.onMessage'] || new Set()).size) transport.invoke('runtime.ack', data.reqId);
          deliver(data.msg, data.sender).then((res) => transport.invoke('runtime.reply', data.reqId, res));
          break;
        case 'runtime.startup':
          emit('runtime.onStartup');
          break;
        case 'runtime.installed':
          emit('runtime.onInstalled', data);
          break;
        case 'alarms.alarm':
          emit('alarms.onAlarm', data);
          break;
        case 'notifications.clicked':
          emit('notifications.onClicked', data);
          break;
        case 'tabs.updated':
          emit('tabs.onUpdated', data.tabId, data.change, data.tab);
          break;
        case 'tabs.removed':
          emit('tabs.onRemoved', data.tabId, data.info);
          break;
        default:
          break;
      }
    });

    const base = ctx.base || 'rp://app/';
    const chrome = {
      runtime: {
        id: 'ritpost-desktop',
        lastError: undefined,
        getURL: (p) => {
          p = String(p || '').replace(/^\//, '');
          // Pages like WhatsApp Web only allow their own images: give them the icon as a data URL.
          if (ctx.kind === 'content' && ctx.icons && ctx.icons[p]) return ctx.icons[p];
          return base + p;
        },
        getManifest: () => clone(ctx.manifest || {}),
        getPlatformInfo: async () => ({ os: ctx.os || 'win' }),
        sendMessage: async (msg) => {
          const res = await transport.invoke('runtime.send', clone(msg));
          if (res && res.error) throw new Error(res.error);
          return res ? res.response : undefined;
        },
        onMessage: event('runtime.onMessage'),
        onStartup: event('runtime.onStartup'),
        onInstalled: event('runtime.onInstalled'),
      },
      storage: {
        local: {
          get: api('storage.get', (keys) => [keys === undefined ? null : keys]),
          set: api('storage.set', (items) => [clone(items)]),
          remove: api('storage.remove'),
          clear: api('storage.clear'),
          getBytesInUse: async () => 0,
        },
        onChanged: event('storage.onChanged'),
      },
      tabs: {
        query: api('tabs.query', (q) => [q || {}]),
        create: api('tabs.create', (o) => [o || {}]),
        update: api('tabs.update', (id, o) => (typeof id === 'object' ? [null, id] : [id, o || {}])),
        get: async (id) => {
          const t = await transport.invoke('tabs.get', id);
          if (!t) throw new Error(`No tab with id: ${id}.`);
          return t;
        },
        remove: api('tabs.remove'),
        sendMessage: async (tabId, msg) => {
          const res = await transport.invoke('tabs.send', tabId, clone(msg));
          if (!res || !res.handled) throw new Error('Could not establish connection. Receiving end does not exist.');
          return res.response;
        },
        onUpdated: event('tabs.onUpdated'),
        onRemoved: event('tabs.onRemoved'),
        onActivated: event('tabs.onActivated'),
      },
      windows: {
        WINDOW_ID_NONE: -1,
        WINDOW_ID_CURRENT: -2,
        getCurrent: async () => ({ id: ctx.windowId ?? (await transport.invoke('windows.lastFocused')).id, focused: true, type: 'normal' }),
        getLastFocused: api('windows.lastFocused'),
        get: api('windows.get'),
        create: api('windows.create', (o) => [o || {}]),
        update: api('windows.update'),
        remove: api('windows.remove'),
        onRemoved: event('windows.onRemoved'),
      },
      scripting: {
        executeScript: api('scripting.execute', (o) => [o || {}]),
      },
      alarms: {
        create: api('alarms.create', (name, info) => (typeof name === 'object' ? ['', name] : [name, info || {}])),
        clear: api('alarms.clear'),
        clearAll: api('alarms.clearAll'),
        get: api('alarms.get'),
        getAll: api('alarms.getAll'),
        onAlarm: event('alarms.onAlarm'),
      },
      notifications: {
        create: api('notifications.create', (id, opts) => (typeof id === 'object' ? ['', id] : [id || '', opts || {}])),
        clear: api('notifications.clear'),
        onClicked: event('notifications.onClicked'),
        onClosed: event('notifications.onClosed'),
      },
      downloads: {
        download: async (o) => {
          const res = await transport.invoke('downloads.download', o || {});
          if (res && res.error) throw new Error(res.error);
          return res && res.id;
        },
      },
      declarativeNetRequest: {
        updateSessionRules: api('dnr.updateSessionRules', (o) => [o || {}]),
        getSessionRules: api('dnr.getSessionRules'),
      },
      sidePanel: {
        open: api('panel.show'),
        setPanelBehavior: async () => {},
        setOptions: async () => {},
      },
      action: { setBadgeText: async () => {}, setBadgeBackgroundColor: async () => {}, setTitle: async () => {}, onClicked: event('action.onClicked') },
      commands: { onCommand: event('commands.onCommand') },
      i18n: { getUILanguage: () => (typeof navigator !== 'undefined' && navigator.language) || 'en', getMessage: () => '' },
    };
    return chrome;
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = makeChrome;
  root.__rpMakeChrome = makeChrome;
})(typeof globalThis !== 'undefined' ? globalThis : this);
