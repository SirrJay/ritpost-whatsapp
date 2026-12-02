'use strict';
/*
 * RitPost Desktop (Windows and macOS).
 * The RitPost extension's own code (panel, background, content scripts, Studio) runs unchanged inside
 * an Electron shell that provides the chrome.* APIs it needs, with WhatsApp Web, Facebook, Instagram
 * and X in built-in tabs and separate profiles for separate accounts.
 */
const { app, BrowserWindow, ipcMain, protocol, net, session, Menu, Tray, nativeImage, shell, dialog, Notification, clipboard } = require('electron');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');
const { ProfileHost } = require('./host');
const { PLATFORMS, cleanUserAgent } = require('./util');

const DEV = !app.isPackaged;
const newerVersion = (a, b) => {
  const x = String(a).split('.').map(Number);
  const y = String(b).split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
/** Release notes as plain text for the update window. */
const cleanNotes = (md) =>
  String(md || '')
    .replace(/\r/g, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/^- /gm, '• ')
    .split('\n')
    .filter((l) => !/^\s*(\*\*)?update:|unzip|chrome:\/\/extensions|attached below/i.test(l))
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 700);
const EXT_DIR = app.isPackaged ? path.join(process.resourcesPath, 'ext') : path.resolve(__dirname, '..', '..');
const UI_DIR = path.join(__dirname, 'ui');
const PALETTE = ['#0e7c66', '#2563eb', '#db2777', '#ea580c', '#7c3aed', '#0891b2', '#65a30d', '#475569'];

// Tests and portable use: keep all data in another folder.
if (process.env.RITPOST_USER_DATA) app.setPath('userData', path.resolve(process.env.RITPOST_USER_DATA));

protocol.registerSchemesAsPrivileged([{ scheme: 'rp', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
app.setAppUserModelId('com.ritworld.ritpost');
app.userAgentFallback = cleanUserAgent(app.userAgentFallback);

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  const desk = {
    hosts: new Map(), // profileId → ProfileHost
    byWc: new Map(), // webContents.id → ProfileHost
    quitting: false,
    lastFocused: null,
    update: null,
    tray: null,
    trayHinted: false,
    settingsFile: '',
    profilesDir: '',
    settings: {},
    profiles: [],
    machineId: '',
    manifest: {},
    contentScripts: [],
    iconData: {},
    appIcon: null,
    extCache: new Map(),

    // ─────────────── settings & profiles ───────────────
    loadSettings() {
      this.settingsFile = path.join(app.getPath('userData'), 'desktop.json');
      this.profilesDir = path.join(app.getPath('userData'), 'profiles');
      let s = {};
      try {
        s = JSON.parse(fs.readFileSync(this.settingsFile, 'utf8'));
      } catch {
        s = {};
      }
      this.settings = { closeToTray: true, startAtLogin: false, autoUpdate: true, notifications: true, panelWidth: 420, panelVisible: true, ...s.settings };
      this.profiles = Array.isArray(s.profiles) && s.profiles.length ? s.profiles : [{ id: 'main', name: 'Main', color: PALETTE[0] }];
      this.lastProfile = s.lastProfile && this.profiles.some((p) => p.id === s.lastProfile) ? s.lastProfile : this.profiles[0].id;
      this.machineId = s.machineId || `desk-${crypto.randomUUID()}`;
      this.saveSettings();
    },
    saveSettings() {
      clearTimeout(this._save);
      this._save = setTimeout(() => {
        try {
          fs.mkdirSync(path.dirname(this.settingsFile), { recursive: true });
          fs.writeFileSync(this.settingsFile, JSON.stringify({ settings: this.settings, profiles: this.profiles, lastProfile: this.lastProfile, machineId: this.machineId }, null, 2));
        } catch (e) {
          console.error('[RitPost] settings not saved', e.message);
        }
      }, 200);
    },
    publicSettings() {
      const login = process.platform === 'linux' ? { openAtLogin: false } : app.getLoginItemSettings();
      return { ...this.settings, startAtLogin: !!login.openAtLogin, dataDir: app.getPath('userData') };
    },
    pushAll() {
      for (const h of this.hosts.values()) h.pushState();
      this.buildTray();
    },

    // ─────────────── the extension's files ───────────────
    loadExtension() {
      this.manifest = JSON.parse(fs.readFileSync(path.join(EXT_DIR, 'manifest.json'), 'utf8'));
      this.manifest.version = app.getVersion() || this.manifest.version;
      this.contentScripts = this.manifest.content_scripts || [];
      const icon = path.join(EXT_DIR, 'icons', 'icon48.png');
      this.iconData = { 'icons/icon48.png': `data:image/png;base64,${fs.readFileSync(icon).toString('base64')}` };
      const big = path.join(__dirname, 'ui', 'icon.png');
      this.appIcon = nativeImage.createFromPath(fs.existsSync(big) ? big : path.join(EXT_DIR, 'icons', 'icon128.png'));
      const cfg = fs.readFileSync(path.join(EXT_DIR, 'lib', 'config.js'), 'utf8');
      this.aiServer = (/aiServer:\s*'([^']+)'/.exec(cfg) || [])[1] || '';
    },
    readExt(rel) {
      if (!DEV && this.extCache.has(rel)) return this.extCache.get(rel);
      const file = path.resolve(EXT_DIR, rel);
      if (!file.startsWith(EXT_DIR)) throw new Error('Bad path');
      const code = fs.readFileSync(file, 'utf8');
      this.extCache.set(rel, code);
      return code;
    },

    // ─────────────── profiles ───────────────
    async openProfile(id, { show = true } = {}) {
      const p = this.profiles.find((x) => x.id === id);
      if (!p) return null;
      let h = this.hosts.get(id);
      if (h) {
        if (show) this.showWindow(h.main.win);
        return h;
      }
      h = new ProfileHost(this, p);
      this.hosts.set(id, h);
      await h.start({ show });
      this.lastProfile = id;
      this.lastFocused = h;
      this.saveSettings();
      this.pushAll();
      return h;
    },
    closeProfile(id) {
      const h = this.hosts.get(id);
      if (!h) return;
      this.hosts.delete(id);
      h.close();
      this.pushAll();
      if (!this.hosts.size && process.platform !== 'darwin' && !this.settings.closeToTray) app.quit();
    },
    showWindow(win) {
      if (!win || win.isDestroyed()) return;
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    },
    trayHint() {
      if (this.trayHinted || !Notification.isSupported()) return;
      this.trayHinted = true;
      new Notification({ title: 'RitPost is still running', body: 'Scheduled posts keep going. Open RitPost from the tray icon, or quit it there.', icon: this.appIcon }).show();
    },

    // ─────────────── every page: right-click menu, shortcuts ───────────────
    decorate(wc, host) {
      wc.on('context-menu', (_e, p) => {
        const items = [];
        if (p.misspelledWord && p.dictionarySuggestions?.length) {
          for (const s of p.dictionarySuggestions.slice(0, 5)) items.push({ label: s, click: () => wc.replaceMisspelling(s) });
          items.push({ label: 'Add to dictionary', click: () => wc.session.addWordToSpellCheckerDictionary(p.misspelledWord) }, { type: 'separator' });
        }
        if (p.linkURL) {
          items.push({ label: 'Open link in browser', click: () => shell.openExternal(p.linkURL) }, { label: 'Copy link address', click: () => clipboard.writeText(p.linkURL) }, { type: 'separator' });
        }
        if (p.mediaType === 'image' && p.srcURL) items.push({ label: 'Copy image', click: () => wc.copyImageAt(p.x, p.y) }, { label: 'Save image as…', click: () => wc.downloadURL(p.srcURL) }, { type: 'separator' });
        if (p.isEditable) items.push({ role: 'undo', enabled: p.editFlags.canUndo }, { role: 'redo', enabled: p.editFlags.canRedo }, { type: 'separator' }, { role: 'cut', enabled: p.editFlags.canCut }, { role: 'copy', enabled: p.editFlags.canCopy }, { role: 'paste', enabled: p.editFlags.canPaste }, { role: 'selectAll' });
        else if (p.selectionText) items.push({ role: 'copy' });
        const c = host.contexts.get(wc.id);
        if (c?.kind === 'content' && !p.isEditable) {
          if (items.length) items.push({ type: 'separator' });
          items.push({ label: 'Back', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() }, { label: 'Reload', click: () => wc.reload() });
        }
        if (DEV) items.push({ type: 'separator' }, { label: 'Inspect', click: () => wc.inspectElement(p.x, p.y) });
        if (items.length) Menu.buildFromTemplate(items).popup();
      });
      wc.on('before-input-event', (e, input) => {
        if (input.type !== 'keyDown') return;
        const mod = process.platform === 'darwin' ? input.meta : input.control;
        const key = input.key.toLowerCase();
        const t = host.activeTab();
        if (mod && ['1', '2', '3', '4'].includes(key)) {
          e.preventDefault();
          host.openPlatform(['whatsapp', 'facebook', 'instagram', 'x'][Number(key) - 1]);
        } else if (mod && input.shift && key === 'p') {
          e.preventDefault();
          host.panelVisible = !host.panelVisible;
          host.layout();
        } else if (mod && !input.shift && key === 'r' && t && host.contexts.get(wc.id)?.kind !== 'panel') {
          e.preventDefault();
          t.wc.reload();
        } else if (mod && (key === '=' || key === '+') && t) {
          e.preventDefault();
          t.wc.setZoomLevel(Math.min(4, t.wc.getZoomLevel() + 0.5));
        } else if (mod && key === '-' && t) {
          e.preventDefault();
          t.wc.setZoomLevel(Math.max(-3, t.wc.getZoomLevel() - 0.5));
        } else if (mod && key === '0' && t) {
          e.preventDefault();
          t.wc.setZoomLevel(0);
        } else if (input.alt && key === 'arrowleft' && t?.wc.navigationHistory.canGoBack()) {
          e.preventDefault();
          t.wc.navigationHistory.goBack();
        } else if (DEV && (key === 'f12' || (mod && input.shift && key === 'i'))) {
          e.preventDefault();
          wc.toggleDevTools();
        }
      });
      // Links in RitPost's own pages (Get premium, help…) open in the normal browser.
      const c = host.contexts.get(wc.id);
      if (c && c.kind !== 'content') {
        wc.setWindowOpenHandler(({ url }) => {
          if (/^rp:\/\/app\//.test(url)) {
            host.createPopupWindow({ url, kind: 'editor' });
            return { action: 'deny' };
          }
          if (/^(https?|mailto):/i.test(url)) shell.openExternal(url);
          return { action: 'deny' };
        });
        wc.on('will-navigate', (e, url) => {
          if (!/^rp:\/\/app\//.test(url)) {
            e.preventDefault();
            if (/^(https?|mailto):/i.test(url)) shell.openExternal(url);
          }
        });
      }
    },

    // ─────────────── tray & menus ───────────────
    buildTray() {
      if (!this.tray) {
        const img = nativeImage.createFromPath(path.join(EXT_DIR, 'icons', process.platform === 'darwin' ? 'icon16.png' : 'icon32.png'));
        this.tray = new Tray(img);
        this.tray.setToolTip('RitPost');
        this.tray.on('click', () => {
          const h = this.lastFocused && this.hosts.has(this.lastFocused.profile.id) ? this.lastFocused : [...this.hosts.values()][0];
          if (h) this.showWindow(h.main.win);
          else this.openProfile(this.lastProfile);
        });
      }
      const menu = Menu.buildFromTemplate([
        { label: 'Open RitPost', click: () => this.tray.emit('click') },
        {
          label: 'Profiles',
          submenu: this.profiles.map((p) => ({ label: `${p.name}${this.hosts.has(p.id) ? ' (open)' : ''}`, click: () => this.openProfile(p.id) })),
        },
        { type: 'separator' },
        { label: 'Start RitPost with the computer', type: 'checkbox', checked: !!this.publicSettings().startAtLogin, click: (i) => this.setLogin(i.checked) },
        { label: 'Check for updates', click: () => this.checkUpdates(true) },
        { type: 'separator' },
        { label: 'Quit RitPost', click: () => ((this.quitting = true), app.quit()) },
      ]);
      this.tray.setContextMenu(menu);
    },
    setLogin(on) {
      if (process.platform === 'linux') return;
      app.setLoginItemSettings({ openAtLogin: !!on, openAsHidden: true, args: ['--hidden'] });
      this.settings.startAtLogin = !!on;
      this.saveSettings();
      this.pushAll();
    },
    buildMenu() {
      const mac = process.platform === 'darwin';
      const template = [
        ...(mac ? [{ label: 'RitPost', submenu: [{ role: 'about' }, { label: 'Check for updates…', click: () => this.checkUpdates(true) }, { type: 'separator' }, { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { label: 'Quit RitPost', accelerator: 'Cmd+Q', click: () => ((this.quitting = true), app.quit()) }] }] : []),
        { label: 'Edit', submenu: [{ role: 'undo' }, { role: 'redo' }, { type: 'separator' }, { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'pasteAndMatchStyle' }, { role: 'selectAll' }] },
        { label: 'View', submenu: [{ role: 'togglefullscreen' }, ...(DEV ? [{ role: 'toggleDevTools' }] : [])] },
        { label: 'Window', submenu: [{ role: 'minimize' }, { role: 'close' }] },
        { label: 'Help', submenu: [{ label: 'RitPost on GitHub', click: () => shell.openExternal('https://github.com/SirrJay/ritpost-whatsapp') }] },
      ];
      Menu.setApplicationMenu(Menu.buildFromTemplate(template));
    },

    // ─────────────── updates ───────────────
    // RitPost checks GitHub for a newer release, asks the user, downloads the installer inside the app
    // (with progress), then installs it and reopens. Profiles, sign-ins and settings are kept.
    /** Message boxes for updates (tests answer them through RITPOST_TEST_ANSWERS, e.g. "0,1"). */
    box(win, opts) {
      if (process.env.RITPOST_TEST_ANSWERS !== undefined) {
        this._answers = this._answers || process.env.RITPOST_TEST_ANSWERS.split(',').map(Number);
        const response = this._answers.length ? this._answers.shift() : opts.cancelId || 0;
        console.log(`[RitPost] dialog: ${opts.message} → ${(opts.buttons || ['OK'])[response]}`);
        return Promise.resolve({ response });
      }
      return win ? dialog.showMessageBox(win, opts) : dialog.showMessageBox(opts);
    },
    updateUrl: process.env.RITPOST_UPDATE_URL || 'https://api.github.com/repos/SirrJay/ritpost-whatsapp/releases/latest',
    async checkUpdates(manual = false) {
      try {
        const res = await net.fetch(this.updateUrl, { headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'RitPost-Desktop' } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const rel = await res.json();
        const latest = String(rel.tag_name || '').replace(/^v/, '');
        const want = process.platform === 'darwin' ? /\.dmg$/i : /Setup.*\.exe$/i;
        const assets = (rel.assets || []).filter((x) => want.test(x.name));
        const asset = process.platform === 'darwin' ? assets.find((x) => x.name.includes(process.arch)) || assets[0] : assets[0];
        if (latest && newerVersion(latest, app.getVersion()) && asset) {
          const keep = this.update && this.update.version === latest ? this.update : null; // a download in progress
          this.update = keep || { version: latest, url: asset.browser_download_url, name: asset.name, size: asset.size || 0, page: rel.html_url, notes: cleanNotes(rel.body), state: 'available', progress: 0 };
        } else this.update = null;
        this.pushAll();
        if (manual) {
          if (this.update) return this.askUpdate(true);
          this.box(this.anyWindow(), { type: 'info', message: 'RitPost is up to date', detail: `You have the newest version, ${app.getVersion()}.` });
        } else if (this.update && this.update.state === 'available') {
          const s = this.settings;
          if (s.skipVersion === latest) return;
          const asked = s.updateAsked && s.updateAsked.version === latest ? s.updateAsked.at : 0;
          if (Date.now() - asked < 20 * 60 * 60 * 1000) return; // “Later”: ask again tomorrow
          const win = this.anyWindow(true);
          if (win) return this.askUpdate(false);
          // Running in the tray: a notification; clicking it asks.
          if (Notification.isSupported()) {
            const n = new Notification({ title: `RitPost ${latest} is available`, body: 'Click to update. Your profiles and sign-ins are kept.', icon: this.appIcon });
            n.on('click', () => {
              const h = [...this.hosts.values()][0];
              if (h) this.showWindow(h.main.win);
              this.askUpdate(true);
            });
            n.show();
          }
        }
      } catch (e) {
        if (manual) this.box(this.anyWindow(), { type: 'warning', message: 'Couldn’t check for updates', detail: `${e.message}\n\nCheck your internet connection and try again.` });
      }
    },
    anyWindow(visibleOnly = false) {
      const f = BrowserWindow.getFocusedWindow();
      if (f) return f;
      const h = this.lastFocused || [...this.hosts.values()][0];
      const w = h && h.main && h.main.win;
      if (!w || w.isDestroyed()) return null;
      if (visibleOnly && (!w.isVisible() || w.isMinimized())) return null;
      return w;
    },
    async askUpdate(manual) {
      const up = this.update;
      if (!up || this._asking) return;
      if (up.state === 'downloading') return;
      if (up.state === 'ready') return this.runInstaller();
      this._asking = true;
      try {
        const r = await this.box(this.anyWindow(), {
          type: 'info',
          title: 'Update RitPost',
          message: `RitPost ${up.version} is available`,
          detail: `You have ${app.getVersion()}.${up.notes ? `\n\nWhat’s new:\n${up.notes}` : ''}\n\nRitPost downloads the update${up.size ? ` (${Math.round(up.size / 1048576)} MB)` : ''}, installs it and opens again. Your profiles, sign-ins and settings are kept.`,
          buttons: ['Update now', 'Later', 'Skip this version'],
          defaultId: 0,
          cancelId: 1,
          noLink: true,
        });
        if (r.response === 0) return this.installUpdate();
        if (r.response === 2) this.settings.skipVersion = up.version;
        else this.settings.updateAsked = { version: up.version, at: Date.now() };
        this.saveSettings();
        if (manual && r.response === 2) this.box(this.anyWindow(), { type: 'info', message: `RitPost won’t remind you about ${up.version}`, detail: 'You can still update from the Update button or Settings → Check for updates.' });
      } finally {
        this._asking = false;
      }
    },
    /** Download the installer with progress, then run it. */
    async installUpdate() {
      const up = this.update;
      if (!up || up.state === 'downloading') return;
      if (up.state === 'ready' && up.file && fs.existsSync(up.file)) return this.runInstaller();
      up.state = 'downloading';
      up.progress = 0;
      this.pushAll();
      const dir = path.join(app.getPath('temp'), 'RitPost-update');
      const file = path.join(dir, up.name.replace(/[^\w.-]+/g, '_'));
      try {
        fs.mkdirSync(dir, { recursive: true });
        const res = await net.fetch(up.url, { headers: { 'User-Agent': 'RitPost-Desktop' } });
        if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
        const total = Number(res.headers.get('content-length')) || up.size || 0;
        const out = fs.createWriteStream(file);
        const reader = res.body.getReader();
        let got = 0;
        let last = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          got += value.length;
          if (!out.write(Buffer.from(value))) await new Promise((ok) => out.once('drain', ok));
          if (total && Date.now() - last > 250) {
            last = Date.now();
            up.progress = Math.min(0.99, got / total);
            this.pushAll();
            for (const h of this.hosts.values()) if (h.main && h.main.win && !h.main.win.isDestroyed()) h.main.win.setProgressBar(up.progress);
          }
        }
        await new Promise((ok, bad) => out.end((e) => (e ? bad(e) : ok())));
        if (up.size && got !== up.size) throw new Error('The download was incomplete');
        up.file = file;
        up.state = 'ready';
        up.progress = 1;
      } catch (e) {
        up.state = 'available';
        up.progress = 0;
        try {
          fs.rmSync(file, { force: true });
        } catch {
          /* ignore */
        }
        this.pushAll();
        for (const h of this.hosts.values()) if (h.main && h.main.win && !h.main.win.isDestroyed()) h.main.win.setProgressBar(-1);
        const r = await this.box(this.anyWindow(), { type: 'warning', message: 'The update couldn’t be downloaded', detail: `${e.message}.\n\nTry again, or download the installer from the RitPost releases page.`, buttons: ['Try again', 'Open the download page', 'Cancel'], defaultId: 0, cancelId: 2, noLink: true });
        if (r.response === 0) return this.installUpdate();
        if (r.response === 1) shell.openExternal(up.page || up.url);
        return;
      }
      for (const h of this.hosts.values()) if (h.main && h.main.win && !h.main.win.isDestroyed()) h.main.win.setProgressBar(-1);
      this.pushAll();
      return this.runInstaller();
    },
    async runInstaller() {
      const up = this.update;
      if (!up || !up.file) return;
      if (process.env.RITPOST_UPDATE_DRYRUN) {
        console.log('[RitPost] update ready', up.file);
        return;
      }
      if (process.platform === 'darwin') {
        // macOS: open the disk image; the user drags RitPost onto Applications (replacing the old one).
        await shell.openPath(up.file);
        await this.box(this.anyWindow(), { type: 'info', message: `Install RitPost ${up.version}`, detail: 'In the window that opened, drag RitPost onto Applications and choose Replace. RitPost now closes so it can be replaced; open it again from Applications.', buttons: ['OK'] });
        this.quitting = true;
        return app.quit();
      }
      // Windows: the installer updates RitPost where it is installed, then opens it again.
      try {
        const { spawn } = require('child_process');
        const child = spawn(up.file, ['--updated', '/S', '--force-run'], { detached: true, stdio: 'ignore' });
        child.on('error', () => shell.openPath(up.file));
        child.unref();
      } catch {
        await shell.openPath(up.file);
      }
      this.quitting = true;
      setTimeout(() => app.quit(), 300);
    },
  };

  // ─────────────── chrome.* calls from the pages ───────────────
  ipcMain.on('rp:ctx', (e) => {
    const h = desk.byWc.get(e.sender.id);
    e.returnValue = h ? h.ctxFor(e.sender.id) : null;
  });
  ipcMain.on('rp:site-boot', (e, url) => {
    const h = desk.byWc.get(e.sender.id);
    const c = h?.contexts.get(e.sender.id);
    if (!h || c?.kind !== 'content') return (e.returnValue = null);
    const { matchesPattern } = require('./util');
    const start = desk.contentScripts
      .filter((cs) => cs.run_at === 'document_start' && cs.world === 'MAIN' && cs.matches.some((m) => matchesPattern(m, url)))
      .flatMap((cs) => cs.js.map((f) => ({ file: f, code: desk.readExt(f) })));
    e.returnValue = { ctx: h.ctxFor(e.sender.id), shim: fs.readFileSync(path.join(__dirname, 'chrome-shim.js'), 'utf8'), start };
  });
  ipcMain.handle('rp:api', async (e, method, ...args) => {
    const h = desk.byWc.get(e.sender.id);
    if (!h) throw new Error('Unknown page');
    return h.api(e.sender.id, method, args);
  });

  // ─────────────── the window header (and desktop settings) ───────────────
  ipcMain.handle('rp:desk', async (e, method, ...args) => {
    const h = desk.byWc.get(e.sender.id);
    if (!h) throw new Error('Unknown page');
    const t = h.activeTab();
    switch (method) {
      case 'state':
        return h.state();
      case 'openPlatform':
        h.openPlatform(args[0]);
        return true;
      case 'activate':
        h.activate(args[0]);
        return true;
      case 'closeTab':
        h.removeTab(args[0]);
        return true;
      case 'nav':
        if (!t) return false;
        if (args[0] === 'back' && t.wc.navigationHistory.canGoBack()) t.wc.navigationHistory.goBack();
        if (args[0] === 'forward' && t.wc.navigationHistory.canGoForward()) t.wc.navigationHistory.goForward();
        if (args[0] === 'reload') t.wc.reload();
        if (args[0] === 'home') {
          const p = t.platform;
          if (p) t.wc.loadURL(PLATFORMS[p].home);
        }
        return true;
      case 'zoom':
        if (!t) return 0;
        t.wc.setZoomLevel(args[0] === 0 ? 0 : Math.max(-3, Math.min(4, t.wc.getZoomLevel() + args[0])));
        return t.wc.getZoomLevel();
      case 'togglePanel':
        h.panelVisible = args[0] === undefined ? !h.panelVisible : !!args[0];
        desk.settings.panelVisible = h.panelVisible;
        desk.saveSettings();
        h.layout();
        return h.panelVisible;
      case 'overlay':
        h.overlay = !!args[0];
        h.layout();
        return true;
      case 'setting': {
        const [k, v] = args;
        if (k === 'startAtLogin') desk.setLogin(v);
        else if (['closeToTray', 'autoUpdate', 'notifications'].includes(k)) desk.settings[k] = !!v;
        else if (k === 'panelWidth') desk.settings.panelWidth = Math.max(340, Math.min(560, Number(v) || 420));
        desk.saveSettings();
        for (const x of desk.hosts.values()) x.layout();
        desk.pushAll();
        return desk.publicSettings();
      }
      case 'profileCreate': {
        const name = String(args[0] || '').trim().slice(0, 40) || `Profile ${desk.profiles.length + 1}`;
        const p = { id: `p${Date.now().toString(36)}`, name, color: PALETTE[desk.profiles.length % PALETTE.length], proxy: '' };
        desk.profiles.push(p);
        desk.saveSettings();
        await desk.openProfile(p.id);
        return p;
      }
      case 'profileUpdate': {
        const p = desk.profiles.find((x) => x.id === args[0]);
        if (!p) throw new Error('No such profile');
        const o = args[1] || {};
        if (o.name !== undefined) p.name = String(o.name).trim().slice(0, 40) || p.name;
        if (o.color && /^#[0-9a-f]{6}$/i.test(o.color)) p.color = o.color;
        if (o.proxy !== undefined) {
          p.proxy = String(o.proxy).trim().slice(0, 200);
          const host = desk.hosts.get(p.id);
          if (host) await host.ses.setProxy(p.proxy ? { proxyRules: p.proxy } : { mode: 'direct' }).catch(() => {});
        }
        desk.saveSettings();
        for (const x of desk.hosts.values()) {
          x.main.win.setTitle(desk.profiles.length > 1 ? `RitPost — ${x.profile.name}` : 'RitPost');
        }
        desk.pushAll();
        return p;
      }
      case 'profileOpen':
        await desk.openProfile(args[0]);
        return true;
      case 'profileDelete': {
        const id = args[0];
        if (desk.profiles.length < 2) throw new Error('RitPost needs at least one profile.');
        const p = desk.profiles.find((x) => x.id === id);
        if (!p) return false;
        const parent = BrowserWindow.fromWebContents(e.sender);
        const r = await dialog.showMessageBox(parent, { type: 'warning', buttons: ['Delete profile', 'Cancel'], defaultId: 1, cancelId: 1, message: `Delete the profile “${p.name}”?`, detail: 'Its groups, messages, schedules, history and sign-ins on this computer are deleted. This can’t be undone. Export a backup in Settings first if you may need it.' });
        if (r.response !== 0) return false;
        desk.closeProfile(id);
        desk.profiles = desk.profiles.filter((x) => x.id !== id);
        if (desk.lastProfile === id) desk.lastProfile = desk.profiles[0].id;
        desk.saveSettings();
        await session.fromPartition(`persist:rp-${id}`).clearStorageData().catch(() => {});
        fs.rmSync(path.join(desk.profilesDir, id), { recursive: true, force: true });
        desk.pushAll();
        if (!desk.hosts.size) desk.openProfile(desk.lastProfile);
        return true;
      }
      case 'signOut': {
        const p = args[0];
        const origins = { whatsapp: ['https://web.whatsapp.com'], facebook: ['https://www.facebook.com', 'https://facebook.com'], instagram: ['https://www.instagram.com'], x: ['https://x.com', 'https://twitter.com'] }[p] || [];
        const parent = BrowserWindow.fromWebContents(e.sender);
        const r = await dialog.showMessageBox(parent, { type: 'question', buttons: ['Sign out', 'Cancel'], defaultId: 1, cancelId: 1, message: `Sign out of ${PLATFORMS[p]?.name || p} in this profile?`, detail: 'RitPost forgets the sign-in on this computer. Your RitPost groups and messages are kept.' });
        if (r.response !== 0) return false;
        for (const origin of origins) await h.ses.clearStorageData({ origin }).catch(() => {});
        for (const tab of h.tabs.values()) if (tab.platform === p && !tab.wc.isDestroyed()) tab.wc.reload();
        return true;
      }
      case 'profileMenu': {
        const win = BrowserWindow.fromWebContents(e.sender);
        const settings = () => !e.sender.isDestroyed() && e.sender.send('rp:desk-event', 'openSettings');
        Menu.buildFromTemplate([
          ...desk.profiles.map((p) => ({
            label: p.id === h.profile.id ? `${p.name}  (this window)` : `${p.name}${desk.hosts.has(p.id) ? '  (open)' : ''}`,
            type: 'radio',
            checked: p.id === h.profile.id,
            click: () => p.id !== h.profile.id && desk.openProfile(p.id),
          })),
          { type: 'separator' },
          { label: 'New profile…', click: settings },
          { label: 'Manage profiles…', click: settings },
        ]).popup({ window: win, x: args[0], y: args[1] });
        return true;
      }
      case 'checkUpdates':
        return desk.checkUpdates(true);
      case 'installUpdate':
        if (desk.update && desk.update.state === 'available') return desk.askUpdate(true);
        return desk.installUpdate();
      case 'openData':
        shell.openPath(path.join(desk.profilesDir, h.profile.id));
        return true;
      case 'openExternal':
        if (/^https?:/i.test(args[0])) shell.openExternal(args[0]);
        return true;
      case 'quit':
        desk.quitting = true;
        app.quit();
        return true;
      default:
        throw new Error(`Unknown action ${method}`);
    }
  });

  // ─────────────── start ───────────────
  app.whenReady().then(async () => {
    desk.loadSettings();
    desk.loadExtension();

    // rp://app/<path>: the extension's files; rp://app/__desktop/<path>: the desktop pages.
    protocol.handle('rp', (req) => {
      const u = new URL(req.url);
      let rel = decodeURIComponent(u.pathname).replace(/^\/+/, '');
      let root = EXT_DIR;
      if (rel.startsWith('__desktop/')) {
        root = UI_DIR;
        rel = rel.slice('__desktop/'.length);
      }
      const file = path.resolve(root, rel);
      if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return new Response('Not found', { status: 404 });
      return net.fetch(pathToFileURL(file).toString());
    });

    // RitPost's server answers the Chrome extension's origin; let it answer the desktop app too.
    if (desk.aiServer) {
      const filter = { urls: [`${desk.aiServer.replace(/\/$/, '')}/*`] };
      session.defaultSession.webRequest.onHeadersReceived(filter, (d, cb) => {
        const h = { ...d.responseHeaders };
        const has = Object.keys(h).some((k) => k.toLowerCase() === 'access-control-allow-origin');
        if (!has) {
          h['Access-Control-Allow-Origin'] = ['rp://app'];
          h['Access-Control-Allow-Methods'] = ['GET, POST, PUT, PATCH, DELETE, OPTIONS'];
          h['Access-Control-Allow-Headers'] = ['Content-Type, Authorization'];
        }
        cb({ responseHeaders: h, statusLine: d.method === 'OPTIONS' && d.statusCode >= 400 ? 'HTTP/1.1 204 No Content' : d.statusLine });
      });
    }

    desk.buildMenu();
    const hidden = process.argv.includes('--hidden') || app.getLoginItemSettings().wasOpenedAsHidden;
    await desk.openProfile(desk.lastProfile, { show: !hidden });
    desk.buildTray();
    if (desk.settings.autoUpdate !== false && (!DEV || process.env.RITPOST_UPDATE_URL)) {
      setTimeout(() => desk.checkUpdates(false), Number(process.env.RITPOST_UPDATE_DELAY) || 15000);
      setInterval(() => desk.checkUpdates(false), 6 * 60 * 60 * 1000);
    }
  });

  app.on('second-instance', () => {
    const h = desk.lastFocused && desk.hosts.has(desk.lastFocused.profile.id) ? desk.lastFocused : [...desk.hosts.values()][0];
    if (h) desk.showWindow(h.main.win);
    else desk.openProfile(desk.lastProfile);
  });
  app.on('activate', () => {
    const h = [...desk.hosts.values()][0];
    if (h) desk.showWindow(h.main.win);
    else desk.openProfile(desk.lastProfile);
  });
  app.on('before-quit', () => {
    desk.quitting = true;
    for (const h of desk.hosts.values()) h.store.flush();
  });
  app.on('window-all-closed', () => {
    // With "keep running in the tray", windows are hidden, not closed. Otherwise quit (except on macOS).
    if (process.platform !== 'darwin' && (desk.quitting || !desk.settings.closeToTray)) app.quit();
  });

  module.exports = desk;
}
