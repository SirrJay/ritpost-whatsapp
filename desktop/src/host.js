'use strict';
/*
 * One RitPost profile: its own data (chrome.storage), its own sign-ins to WhatsApp, Facebook,
 * Instagram and X (an Electron session), its window, its tabs and its background page.
 */
const { BrowserWindow, WebContentsView, session, Notification, dialog, shell, app } = require('electron');
const fs = require('fs');
const path = require('path');
const { Store } = require('./storage');
const { PLATFORMS, platformOf, matchesPattern, cleanUserAgent, isAuthUrl } = require('./util');

const HEADER_H = 52;
const WORLD = 1001;
let nextTabId = 1;
let nextReq = 1;

class ProfileHost {
  constructor(desk, profile) {
    this.desk = desk; // the app (settings, paths, manifest…)
    this.profile = profile;
    this.partition = `persist:rp-${profile.id}`;
    this.ses = session.fromPartition(this.partition);
    this.store = new Store(path.join(desk.profilesDir, profile.id, 'storage'));
    this.contexts = new Map(); // webContents.id → { kind, tabId, windowId, wc }
    this.tabs = new Map(); // tabId → { id, wc, view, windowId, kind: 'site' | 'page', url, title, status }
    this.windows = new Map(); // windowId → { id, win, kind: 'main' | 'popup' | 'editor', active: tabId, order: [tabIds] }
    this.alarms = new Map();
    this.notes = new Map();
    this.pending = new Map();
    this.dnr = [];
    this.panelVisible = desk.settings.panelVisible !== false;
    this.overlay = false;
    this.main = null;
    this.bg = null;
    this.closing = false;
  }

  // ─────────────── start / stop ───────────────
  async start({ show = true } = {}) {
    this.setupSession();
    if (!this.store.get('aiInstallId').aiInstallId) this.store.set({ aiInstallId: this.desk.machineId });
    this.createMainWindow(show);
    this.createBackground();
  }

  setupSession() {
    const ses = this.ses;
    ses.setUserAgent(cleanUserAgent(ses.getUserAgent()));
    if (this.profile.proxy) ses.setProxy({ proxyRules: this.profile.proxy }).catch(() => {});
    ses.setPermissionRequestHandler((wc, permission, cb, details) => {
      const allowed = ['notifications', 'media', 'clipboard-sanitized-write', 'fullscreen', 'pointerLock'];
      cb(allowed.includes(permission) && !!platformOf(details.requestingUrl || wc.getURL()));
    });
    ses.setPermissionCheckHandler((wc, permission, origin) => ['notifications', 'media', 'clipboard-sanitized-write', 'fullscreen'].includes(permission) && !!platformOf(origin));
    // Network rules (Instagram Stories ask for the phone layout in their own window).
    ses.webRequest.onBeforeSendHeaders((details, cb) => {
      const tab = this.tabByWc(details.webContentsId);
      if (!tab || !this.dnr.length) return cb({ requestHeaders: details.requestHeaders });
      const headers = { ...details.requestHeaders };
      let host = '';
      try {
        host = new URL(details.url).hostname;
      } catch {
        /* ignore */
      }
      for (const rule of this.dnr) {
        const c = rule.condition || {};
        if (c.tabIds && !c.tabIds.includes(tab.id)) continue;
        if (c.requestDomains && !c.requestDomains.some((d) => host === d || host.endsWith(`.${d}`))) continue;
        if (rule.action?.type !== 'modifyHeaders') continue;
        for (const h of rule.action.requestHeaders || []) {
          const key = Object.keys(headers).find((k) => k.toLowerCase() === h.header.toLowerCase()) || h.header;
          if (h.operation === 'remove') delete headers[key];
          else headers[key] = h.value;
        }
      }
      cb({ requestHeaders: headers });
    });
    ses.on('will-download', (_e, item) => {
      // Downloads from the sites (WhatsApp media…) go to the Downloads folder, with a save dialog.
      item.setSaveDialogOptions({ defaultPath: path.join(app.getPath('downloads'), item.getFilename()) });
    });
  }

  close() {
    this.closing = true;
    this.store.flush();
    for (const a of this.alarms.values()) clearTimeout(a.timer);
    for (const w of [...this.windows.values()]) if (!w.win.isDestroyed()) w.win.destroy();
    if (this.bg && !this.bg.isDestroyed()) this.bg.destroy();
  }

  // ─────────────── contexts ───────────────
  register(wc, info) {
    this.contexts.set(wc.id, { ...info, wc });
    this.desk.byWc.set(wc.id, this);
    wc.once('destroyed', () => {
      this.contexts.delete(wc.id);
      this.desk.byWc.delete(wc.id);
      for (const [id, p] of this.pending) if (p.wcId === wc.id) (this.pending.delete(id), p.resolve({ handled: false }));
    });
    this.desk.decorate(wc, this);
  }

  ctxFor(wcId) {
    const c = this.contexts.get(wcId);
    if (!c) return null;
    const base = { kind: c.kind, windowId: c.windowId ?? this.main?.id ?? null, tabId: c.tabId ?? null, manifest: this.desk.manifest, base: 'rp://app/', os: process.platform === 'darwin' ? 'mac' : 'win', profile: { id: this.profile.id, name: this.profile.name, color: this.profile.color } };
    if (c.kind === 'content') base.icons = this.desk.iconData;
    return base;
  }

  tabByWc(wcId) {
    for (const t of this.tabs.values()) if (t.wc && !t.wc.isDestroyed() && t.wc.id === wcId) return t;
    return null;
  }

  broadcast(type, data, filter = () => true) {
    for (const c of this.contexts.values()) if (filter(c) && !c.wc.isDestroyed()) c.wc.send('rp:event', type, data);
  }

  // ─────────────── windows ───────────────
  createMainWindow(show) {
    const s = this.desk.settings;
    const b = this.profile.bounds || {};
    const win = new BrowserWindow({
      width: b.width || 1360,
      height: b.height || 860,
      x: b.x,
      y: b.y,
      minWidth: 980,
      minHeight: 620,
      show: false,
      title: this.desk.profiles.length > 1 ? `RitPost — ${this.profile.name}` : 'RitPost',
      backgroundColor: '#0b1220',
      icon: this.desk.appIcon,
      autoHideMenuBar: true,
      webPreferences: { preload: path.join(__dirname, 'preload-trusted.js'), contextIsolation: false, sandbox: false, nodeIntegration: false, spellcheck: false },
    });
    const w = { id: win.id, win, kind: 'main', active: null, order: [] };
    this.windows.set(win.id, w);
    this.main = w;
    this.register(win.webContents, { kind: 'shell', windowId: win.id });
    win.loadURL('rp://app/__desktop/shell.html');
    win.once('ready-to-show', () => {
      if (b.maximized) win.maximize();
      if (show) win.show();
    });

    // The RitPost panel (the extension's side panel) on the left.
    const panel = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload-trusted.js'), contextIsolation: false, sandbox: false, nodeIntegration: false, spellcheck: true, backgroundThrottling: false } });
    this.register(panel.webContents, { kind: 'panel', windowId: win.id });
    win.contentView.addChildView(panel);
    panel.webContents.loadURL('rp://app/popup/popup.html');
    w.panel = panel;

    const relayout = () => this.layout();
    win.on('resize', relayout);
    win.on('maximize', relayout);
    win.on('unmaximize', relayout);
    win.on('enter-full-screen', relayout);
    win.on('leave-full-screen', relayout);
    win.on('focus', () => (this.desk.lastFocused = this));
    const saveBounds = () => {
      if (win.isDestroyed() || win.isMinimized()) return;
      this.profile.bounds = { ...(win.isMaximized() ? this.profile.bounds : win.getNormalBounds()), maximized: win.isMaximized() };
      this.desk.saveSettings();
    };
    win.on('resized', saveBounds);
    win.on('moved', saveBounds);
    win.on('close', (e) => {
      saveBounds();
      if (!this.desk.quitting && !this.closing && s.closeToTray !== false) {
        e.preventDefault();
        win.hide();
        this.desk.trayHint();
      }
    });
    win.on('closed', () => {
      if (!this.closing) this.desk.closeProfile(this.profile.id);
    });
    this.layout();
    return w;
  }

  layout() {
    const w = this.main;
    if (!w || w.win.isDestroyed()) return;
    const { width, height } = w.win.getContentBounds();
    const pw = this.panelVisible && !this.overlay ? Math.min(Math.max(340, this.desk.settings.panelWidth || 420), Math.floor(width * 0.6)) : 0;
    w.panel.setVisible(pw > 0);
    if (pw) w.panel.setBounds({ x: 0, y: HEADER_H, width: pw, height: height - HEADER_H });
    for (const id of w.order) {
      const t = this.tabs.get(id);
      if (!t?.view) continue;
      const on = id === w.active && !this.overlay;
      t.view.setVisible(on);
      if (on) t.view.setBounds({ x: pw, y: HEADER_H, width: Math.max(0, width - pw), height: Math.max(0, height - HEADER_H) });
    }
    this.pushState();
  }

  /** What the window header shows. */
  state() {
    const w = this.main;
    const tabs = (w?.order || []).map((id) => this.tabs.get(id)).filter(Boolean).map((t) => this.tabInfo(t));
    return {
      profile: this.profile,
      profiles: this.desk.profiles.map((p) => ({ id: p.id, name: p.name, color: p.color, open: this.desk.hosts.has(p.id) })),
      tabs,
      active: w?.active ?? null,
      panelVisible: this.panelVisible,
      canBack: !!this.activeTab()?.wc?.navigationHistory?.canGoBack(),
      canForward: !!this.activeTab()?.wc?.navigationHistory?.canGoForward(),
      settings: this.desk.publicSettings(),
      version: app.getVersion(),
      os: process.platform,
      update: this.desk.update || null,
    };
  }

  pushState() {
    const w = this.main;
    if (!w || w.win.isDestroyed() || w.win.webContents.isDestroyed()) return;
    clearTimeout(this._push);
    this._push = setTimeout(() => !w.win.webContents.isDestroyed() && w.win.webContents.send('rp:desk-event', 'state', this.state()), 30);
  }

  activeTab() {
    return this.main?.active ? this.tabs.get(this.main.active) : null;
  }

  // ─────────────── background page ───────────────
  createBackground() {
    const bg = new BrowserWindow({
      show: false,
      webPreferences: { preload: path.join(__dirname, 'preload-trusted.js'), contextIsolation: false, sandbox: false, nodeIntegration: false, backgroundThrottling: false },
    });
    this.bg = bg;
    this.register(bg.webContents, { kind: 'bg' });
    bg.loadURL('rp://app/__desktop/bg.html');
  }

  /** The background page finished loading: tell it why it started (Chrome's onInstalled / onStartup). */
  bgReady() {
    const ver = this.desk.manifest.version;
    const seen = this.store.get('__desktopVersion').__desktopVersion;
    this.store.set({ __desktopVersion: ver });
    const bgc = [...this.contexts.values()].find((c) => c.kind === 'bg');
    if (!bgc) return;
    if (!seen) bgc.wc.send('rp:event', 'runtime.installed', { reason: 'install' });
    else {
      if (seen !== ver) bgc.wc.send('rp:event', 'runtime.installed', { reason: 'update', previousVersion: seen });
      bgc.wc.send('rp:event', 'runtime.startup');
    }
  }

  // ─────────────── tabs ───────────────
  tabInfo(t) {
    const w = this.windows.get(t.windowId);
    return {
      id: t.id,
      windowId: t.windowId,
      index: w ? w.order.indexOf(t.id) : 0,
      url: t.url || '',
      pendingUrl: t.url || '',
      title: t.title || (t.platform ? PLATFORMS[t.platform].name : 'RitPost'),
      status: t.status || 'complete',
      active: w ? w.active === t.id : true,
      highlighted: w ? w.active === t.id : true,
      pinned: false,
      incognito: false,
      platform: platformOf(t.url) || t.platform || null,
      audible: false,
    };
  }

  createSiteTab(windowId, url, { active = true } = {}) {
    const w = this.windows.get(windowId) || this.main;
    const view = new WebContentsView({
      webPreferences: { partition: this.partition, preload: path.join(__dirname, 'preload-site.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true, backgroundThrottling: false },
    });
    const id = nextTabId++;
    const tab = { id, view, wc: view.webContents, windowId: w.id, kind: 'site', url, title: '', status: 'loading', platform: platformOf(url) };
    this.tabs.set(id, tab);
    this.register(view.webContents, { kind: 'content', tabId: id, windowId: w.id });
    this.wireSite(tab);
    w.win.contentView.addChildView(view);
    w.order.push(id);
    if (active || !w.active) w.active = id;
    view.webContents.loadURL(url || 'about:blank').catch(() => {});
    this.layout();
    return tab;
  }

  wireSite(tab) {
    const wc = tab.wc;
    const changed = (change) => {
      this.broadcast('tabs.updated', { tabId: tab.id, change, tab: this.tabInfo(tab) }, (c) => c.kind !== 'content');
      this.pushState();
    };
    wc.on('did-start-loading', () => {
      tab.status = 'loading';
      changed({ status: 'loading' });
    });
    wc.on('did-stop-loading', () => {
      tab.status = 'complete';
      changed({ status: 'complete' });
    });
    const nav = (_e, url) => {
      tab.url = url;
      if (platformOf(url)) tab.platform = platformOf(url);
      changed({ url });
    };
    wc.on('did-navigate', nav);
    wc.on('did-navigate-in-page', (e, url, isMain) => isMain && nav(e, url));
    wc.on('page-title-updated', (_e, title) => {
      tab.title = title;
      changed({ title });
    });
    // RitPost's content scripts, as the extension's manifest lists them (document_idle).
    wc.on('dom-ready', () => this.injectFor(tab, wc.getURL()));
    wc.setWindowOpenHandler((d) => this.openFromSite(tab, d));
    wc.on('render-process-gone', (_e, details) => {
      if (details.reason !== 'clean-exit' && !this.closing) setTimeout(() => !wc.isDestroyed() && wc.reload(), 1500);
    });
  }

  /** Links and pop-ups opened by a site. */
  openFromSite(tab, d) {
    const url = d.url;
    if (isAuthUrl(url) || url === 'about:blank' || (d.disposition === 'new-window' && platformOf(url))) {
      return {
        action: 'allow',
        overrideBrowserWindowOptions: { width: 560, height: 720, autoHideMenuBar: true, icon: this.desk.appIcon, webPreferences: { partition: this.partition, contextIsolation: true, sandbox: true } },
      };
    }
    if (platformOf(url)) {
      this.createSiteTab(tab.windowId, url, { active: true });
      return { action: 'deny' };
    }
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  }

  injectFor(tab, url) {
    for (const cs of this.desk.contentScripts) {
      if ((cs.run_at || 'document_idle') === 'document_start') continue;
      if (!cs.matches.some((m) => matchesPattern(m, url))) continue;
      this.runFiles(tab.wc, cs.js, cs.world).catch(() => {});
    }
  }

  async runFiles(wc, files, world) {
    const results = [];
    for (const f of files || []) {
      if (wc.isDestroyed()) break;
      const code = this.desk.readExt(f);
      const r = world === 'MAIN' ? await wc.executeJavaScript(code, false) : await wc.executeJavaScriptInIsolatedWorld(WORLD, [{ code, url: `rp://app/${f}` }]);
      results.push({ frameId: 0, result: r === undefined ? null : r });
    }
    return results;
  }

  activate(tabId) {
    const t = this.tabs.get(tabId);
    if (!t) return;
    const w = this.windows.get(t.windowId);
    if (!w) return;
    w.active = tabId;
    if (w.kind === 'main') this.layout();
    this.broadcast('tabs.updated', { tabId, change: { active: true }, tab: this.tabInfo(t) }, (c) => c.kind !== 'content');
  }

  removeTab(tabId) {
    const t = this.tabs.get(tabId);
    if (!t) return;
    const w = this.windows.get(t.windowId);
    this.tabs.delete(tabId);
    if (w) {
      w.order = w.order.filter((x) => x !== tabId);
      if (w.active === tabId) w.active = w.order[w.order.length - 1] ?? null;
      if (t.view && !w.win.isDestroyed()) w.win.contentView.removeChildView(t.view);
    }
    if (t.wc && !t.wc.isDestroyed()) {
      if (t.view) t.wc.close();
      else if (w && w.kind !== 'main' && !w.win.isDestroyed()) w.win.close();
    }
    this.broadcast('tabs.removed', { tabId, info: { windowId: t.windowId, isWindowClosing: false } }, (c) => c.kind !== 'content');
    if (w?.kind === 'main') this.layout();
  }

  /** The tab for a platform in the main window, opened if needed. */
  openPlatform(p) {
    const existing = this.main.order.map((id) => this.tabs.get(id)).find((t) => t && (platformOf(t.url) || t.platform) === p);
    if (existing) return this.activate(existing.id), existing;
    return this.createSiteTab(this.main.id, PLATFORMS[p].home, { active: true });
  }

  /** An extra window (Instagram Story in a phone-sized window, Studio editor…). */
  createPopupWindow({ url = 'about:blank', width, height, kind = 'popup', focused = true }) {
    const site = kind !== 'editor';
    const win = new BrowserWindow({
      width: Math.max(360, width || (site ? 430 : 1200)),
      height: Math.max(500, height || (site ? 880 : 820)),
      autoHideMenuBar: true,
      icon: this.desk.appIcon,
      show: focused,
      title: site ? 'RitPost' : 'RitPost Studio',
      webPreferences: site
        ? { partition: this.partition, preload: path.join(__dirname, 'preload-site.js'), contextIsolation: true, sandbox: true, spellcheck: true, backgroundThrottling: false }
        : { preload: path.join(__dirname, 'preload-trusted.js'), contextIsolation: false, sandbox: false, nodeIntegration: false, spellcheck: true },
    });
    const w = { id: win.id, win, kind, active: null, order: [] };
    this.windows.set(win.id, w);
    const id = nextTabId++;
    const tab = { id, view: null, wc: win.webContents, windowId: win.id, kind: site ? 'site' : 'page', url, title: '', status: 'loading', platform: platformOf(url) };
    this.tabs.set(id, tab);
    w.order.push(id);
    w.active = id;
    this.register(win.webContents, site ? { kind: 'content', tabId: id, windowId: win.id } : { kind: 'editor', tabId: id, windowId: win.id });
    if (site) this.wireSite(tab);
    else {
      win.webContents.on('did-navigate', (_e, u) => (tab.url = u));
      win.webContents.setWindowOpenHandler(({ url: u }) => (/^https?:/i.test(u) && shell.openExternal(u), { action: 'deny' }));
    }
    win.on('closed', () => {
      this.windows.delete(w.id);
      if (this.tabs.has(id)) {
        this.tabs.delete(id);
        this.broadcast('tabs.removed', { tabId: id, info: { windowId: w.id, isWindowClosing: true } }, (c) => c.kind !== 'content');
      }
    });
    win.loadURL(url).catch(() => {});
    return { w, tab };
  }

  // ─────────────── chrome.* API (called from the pages) ───────────────
  async api(senderId, method, args) {
    const c = this.contexts.get(senderId);
    switch (method) {
      // storage
      case 'storage.get':
        return this.store.get(args[0]);
      case 'storage.set':
        return this.changed(this.store.set(args[0]));
      case 'storage.remove':
        return this.changed(this.store.remove(args[0]));
      case 'storage.clear':
        return this.changed(this.store.clear());

      // messages
      case 'runtime.send':
        return this.runtimeSend(senderId, args[0]);
      case 'runtime.reply': {
        const p = this.pending.get(`${args[0]}|${senderId}`);
        if (p) {
          this.pending.delete(`${args[0]}|${senderId}`);
          clearTimeout(p.timer);
          p.resolve(args[1] || { handled: false });
        }
        return true;
      }
      case 'runtime.ack': {
        const p = this.pending.get(`${args[0]}|${senderId}`);
        if (p) {
          p.acked = true;
          clearTimeout(p.timer);
        }
        return true;
      }
      case 'tabs.send':
        return this.tabsSend(args[0], args[1], senderId);

      // tabs
      case 'tabs.query':
        return this.tabsQuery(args[0] || {}, c);
      case 'tabs.get': {
        const t = this.tabs.get(args[0]);
        return t ? this.tabInfo(t) : null;
      }
      case 'tabs.create':
        return this.tabsCreate(args[0] || {}, c);
      case 'tabs.update': {
        const t = this.tabs.get(args[0] ?? c?.tabId) || this.activeTab();
        if (!t) throw new Error(`No tab with id: ${args[0]}.`);
        const o = args[1] || {};
        if (o.url) {
          t.url = o.url;
          t.wc.loadURL(o.url).catch(() => {});
        }
        if (o.active) this.activate(t.id);
        return this.tabInfo(t);
      }
      case 'tabs.remove':
        for (const id of [].concat(args[0])) this.removeTab(id);
        return true;

      // windows
      case 'windows.lastFocused':
        return this.windowInfo(this.focusedWindow());
      case 'windows.get':
        return this.windowInfo(this.windows.get(args[0]));
      case 'windows.update': {
        const w = this.windows.get(args[0]) || this.main;
        if (w && (args[1] || {}).focused) this.desk.showWindow(w.win);
        return this.windowInfo(w);
      }
      case 'windows.create': {
        const o = args[0] || {};
        if (o.type !== 'popup' && (!o.url || o.url === 'about:blank')) {
          // "Open a normal window": RitPost has one main window per profile.
          this.desk.showWindow(this.main.win);
          return this.windowInfo(this.main);
        }
        const { w } = this.createPopupWindow({ url: o.url, width: o.width, height: o.height, focused: o.focused !== false });
        return this.windowInfo(w);
      }
      case 'windows.remove': {
        const w = this.windows.get(args[0]);
        if (w && w.kind !== 'main') w.win.close();
        return true;
      }

      // scripting
      case 'scripting.execute': {
        const o = args[0] || {};
        const t = this.tabs.get(o.target?.tabId);
        if (!t || t.wc.isDestroyed()) throw new Error('No tab with that id.');
        if (o.func) throw new Error('scripting.executeScript with func is not supported in RitPost Desktop.');
        return this.runFiles(t.wc, o.files, o.world);
      }

      // alarms
      case 'alarms.create':
        return this.alarmCreate(args[0] || '', args[1] || {});
      case 'alarms.clear': {
        const a = this.alarms.get(args[0] || '');
        if (a) clearTimeout(a.timer);
        return this.alarms.delete(args[0] || '');
      }
      case 'alarms.clearAll':
        for (const a of this.alarms.values()) clearTimeout(a.timer);
        this.alarms.clear();
        return true;
      case 'alarms.get': {
        const a = this.alarms.get(args[0] || '');
        return a ? { name: a.name, scheduledTime: a.scheduledTime, periodInMinutes: a.periodInMinutes } : undefined;
      }
      case 'alarms.getAll':
        return [...this.alarms.values()].map((a) => ({ name: a.name, scheduledTime: a.scheduledTime, periodInMinutes: a.periodInMinutes }));

      // notifications
      case 'notifications.create':
        return this.notify(args[0], args[1] || {});
      case 'notifications.clear': {
        const n = this.notes.get(args[0]);
        if (n) n.close();
        this.notes.delete(args[0]);
        return !!n;
      }

      // downloads
      case 'downloads.download':
        return this.download(args[0] || {}, c);

      // network rules
      case 'dnr.updateSessionRules': {
        const o = args[0] || {};
        const rm = new Set(o.removeRuleIds || []);
        this.dnr = this.dnr.filter((r) => !rm.has(r.id)).concat(o.addRules || []);
        // Pages read navigator.userAgent too: give the Story window the phone browser's.
        for (const r of o.addRules || []) {
          const ua = (r.action?.requestHeaders || []).find((h) => h.header.toLowerCase() === 'user-agent');
          for (const id of r.condition?.tabIds || []) {
            const t = this.tabs.get(id);
            if (ua && t && !t.wc.isDestroyed()) t.wc.setUserAgent(ua.value);
          }
        }
        return true;
      }
      case 'dnr.getSessionRules':
        return this.dnr;

      // side panel
      case 'panel.show':
        this.panelVisible = true;
        this.layout();
        this.desk.showWindow(this.main.win);
        return true;

      case 'bg.ready':
        this.bgReady();
        return true;

      default:
        throw new Error(`RitPost Desktop doesn't support ${method}.`);
    }
  }

  changed(changes) {
    if (Object.keys(changes).length) this.broadcast('storage.changed', changes);
    return undefined;
  }

  /** chrome.runtime.sendMessage: to the background and RitPost's pages (never to content scripts), first answer wins. */
  runtimeSend(senderId, msg) {
    const from = this.contexts.get(senderId);
    const targets = [...this.contexts.entries()].filter(([id, c]) => id !== senderId && ['bg', 'panel', 'editor'].includes(c.kind) && !c.wc.isDestroyed());
    if (!targets.length) return { error: 'Could not establish connection. Receiving end does not exist.' };
    const sender = { id: 'ritpost-desktop', url: from?.wc?.getURL?.() || '', origin: 'rp://app' };
    if (from?.kind === 'content') {
      const t = this.tabs.get(from.tabId);
      if (t) sender.tab = this.tabInfo(t);
      sender.frameId = 0;
    }
    return new Promise((resolve) => {
      let left = targets.length;
      let done = false;
      for (const [id, c] of targets) {
        this.request(id, c.wc, msg, sender, 3000).then((res) => {
          if (done) return;
          if (res && res.handled) {
            done = true;
            return resolve({ response: res.response });
          }
          if (--left === 0) resolve({ error: 'Could not establish connection. Receiving end does not exist.' });
        });
      }
    });
  }

  tabsSend(tabId, msg, senderId) {
    const t = this.tabs.get(tabId);
    if (!t || t.wc.isDestroyed()) return { handled: false };
    const sender = { id: 'ritpost-desktop', origin: 'rp://app', url: this.contexts.get(senderId)?.wc?.getURL?.() || '' };
    return this.request(t.wc.id, t.wc, msg, sender, 2500);
  }

  /** Send one message; unanswered and unacknowledged after `ackMs` means nobody is listening. */
  request(wcId, wc, msg, sender, ackMs) {
    return new Promise((resolve) => {
      const reqId = nextReq++;
      const key = `${reqId}|${wcId}`;
      const p = { wcId, resolve, acked: false };
      p.timer = setTimeout(() => {
        if (!p.acked && this.pending.has(key)) {
          this.pending.delete(key);
          resolve({ handled: false });
        }
      }, ackMs);
      this.pending.set(key, p);
      try {
        wc.send('rp:event', 'runtime.message', { reqId, msg, sender });
      } catch {
        this.pending.delete(key);
        clearTimeout(p.timer);
        resolve({ handled: false });
      }
    });
  }

  focusedWindow() {
    const f = BrowserWindow.getFocusedWindow();
    return (f && this.windows.get(f.id)) || this.main;
  }

  windowInfo(w) {
    if (!w) return { id: -1, focused: false, type: 'normal' };
    const b = w.win.isDestroyed() ? {} : w.win.getBounds();
    return { id: w.id, focused: !w.win.isDestroyed() && w.win.isFocused(), type: w.kind === 'main' ? 'normal' : 'popup', state: !w.win.isDestroyed() && w.win.isMinimized() ? 'minimized' : 'normal', ...b, tabs: w.order.map((id) => this.tabs.get(id)).filter(Boolean).map((t) => this.tabInfo(t)) };
  }

  tabsQuery(q, c) {
    let list = [...this.tabs.values()];
    const cur = c?.windowId ?? this.focusedWindow()?.id;
    if (q.windowId !== undefined && q.windowId !== -2) list = list.filter((t) => t.windowId === q.windowId);
    if (q.windowId === -2 || q.currentWindow) list = list.filter((t) => t.windowId === cur);
    if (q.lastFocusedWindow) list = list.filter((t) => t.windowId === this.focusedWindow()?.id);
    if (q.windowType) list = list.filter((t) => (this.windows.get(t.windowId)?.kind === 'main' ? 'normal' : 'popup') === q.windowType);
    if (q.active !== undefined) list = list.filter((t) => (this.windows.get(t.windowId)?.active === t.id) === q.active);
    if (q.status) list = list.filter((t) => (t.status || 'complete') === q.status);
    if (q.url) {
      const pats = [].concat(q.url);
      list = list.filter((t) => pats.some((p) => matchesPattern(p, t.url || '')));
    }
    return list.map((t) => this.tabInfo(t));
  }

  tabsCreate(o, c) {
    const url = o.url || 'about:blank';
    if (/^rp:\/\/app\//.test(url)) {
      const { tab } = this.createPopupWindow({ url, kind: 'editor' });
      return this.tabInfo(tab);
    }
    const w = this.windows.get(o.windowId) && this.windows.get(o.windowId).kind === 'main' ? this.windows.get(o.windowId) : this.main;
    // Two parts of RitPost asking for the same page at the same moment get the same tab, not two.
    const key = url.replace(/[?#].*$/, '').replace(/\/+$/, '');
    const recent = this.recentCreate;
    if (recent && recent.key === key && Date.now() - recent.at < 4000 && this.tabs.has(recent.id)) {
      if (o.active !== false) this.activate(recent.id);
      return this.tabInfo(this.tabs.get(recent.id));
    }
    const tab = this.createSiteTab(w.id, url, { active: o.active !== false });
    this.recentCreate = { key, at: Date.now(), id: tab.id };
    return this.tabInfo(tab);
  }

  alarmCreate(name, info) {
    const old = this.alarms.get(name);
    if (old) clearTimeout(old.timer);
    const now = Date.now();
    const when = info.when ?? now + (info.delayInMinutes ?? info.periodInMinutes ?? 0) * 60000;
    const a = { name, scheduledTime: when, periodInMinutes: info.periodInMinutes };
    const arm = () => {
      const wait = Math.max(0, a.scheduledTime - Date.now());
      a.timer = setTimeout(() => {
        if (a.scheduledTime - Date.now() > 1000) return arm(); // longer than setTimeout allows: wait again
        this.broadcast('alarms.alarm', { name: a.name, scheduledTime: a.scheduledTime, periodInMinutes: a.periodInMinutes }, (x) => x.kind === 'bg');
        if (a.periodInMinutes) {
          a.scheduledTime = Date.now() + a.periodInMinutes * 60000;
          arm();
        } else this.alarms.delete(name);
      }, Math.min(wait, 2 ** 31 - 1));
    };
    this.alarms.set(name, a);
    arm();
    return undefined;
  }

  notify(id, o) {
    id = id || `n${Date.now()}`;
    if (this.desk.settings.notifications === false || !Notification.isSupported()) return id;
    const n = new Notification({ title: o.title || 'RitPost', body: o.message || '', icon: this.desk.appIcon, silent: !!o.silent });
    n.on('click', () => {
      this.desk.showWindow(this.main.win);
      this.broadcast('notifications.clicked', id, (x) => x.kind === 'bg');
    });
    n.show();
    this.notes.set(id, n);
    return id;
  }

  async download(o, c) {
    const parent = c ? BrowserWindow.fromWebContents(c.wc) || this.main.win : this.main.win;
    const defaultPath = path.join(app.getPath('downloads'), o.filename || 'download');
    let target = defaultPath;
    if (o.saveAs !== false) {
      const r = await dialog.showSaveDialog(parent, { defaultPath });
      if (r.canceled || !r.filePath) return { error: 'Download canceled by the user.' };
      target = r.filePath;
    }
    const m = /^data:([^,]*?)(;base64)?,(.*)$/s.exec(o.url || '');
    if (!m) return { error: 'Only files made by RitPost can be saved.' };
    const buf = m[2] ? Buffer.from(m[3], 'base64') : Buffer.from(decodeURIComponent(m[3]), 'utf8');
    fs.writeFileSync(target, buf);
    return { id: Date.now() };
  }
}

module.exports = { ProfileHost, HEADER_H };
