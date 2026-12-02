'use strict';
/* RitPost Desktop window header: platform tabs, profile, panel toggle, navigation, settings. */
const $ = (id) => document.getElementById(id);
const desk = window.rpDesktop;
const WA = '<svg viewBox="0 0 20 20"><path d="M10 2a8 8 0 0 0-6.9 12.04L2 18l4.08-1.07A8 8 0 1 0 10 2Zm0 1.5a6.5 6.5 0 1 1-3.3 12.1l-.26-.15-2.28.6.61-2.21-.17-.27A6.5 6.5 0 0 1 10 3.5Zm-2.6 3.1c-.17 0-.45.06-.68.32-.23.25-.9.88-.9 2.14s.92 2.48 1.05 2.65c.13.17 1.8 2.86 4.45 3.9 2.2.86 2.65.69 3.13.65.48-.05 1.55-.64 1.77-1.25.22-.62.22-1.14.15-1.25-.06-.11-.23-.17-.49-.3-.25-.13-1.54-.76-1.78-.85-.24-.08-.41-.13-.58.13-.17.25-.67.84-.82 1.01-.15.17-.3.2-.56.06-.26-.13-1.09-.4-2.07-1.27-.77-.68-1.28-1.53-1.43-1.79-.15-.25-.02-.39.11-.52.12-.11.26-.3.39-.45.13-.15.17-.25.26-.42.08-.17.04-.32-.02-.45-.07-.13-.57-1.4-.8-1.9-.2-.48-.4-.42-.56-.43h-.47Z"/></svg>';
const PLAT = {
  whatsapp: { name: 'WhatsApp', cls: 'wa', icon: WA, blurb: 'Your groups on WhatsApp Web' },
  facebook: { name: 'Facebook', cls: 'fb', icon: 'f', blurb: 'Groups and the Pages you manage' },
  instagram: { name: 'Instagram', cls: 'ig', icon: '◎', blurb: 'Posts, carousels, Reels, Stories' },
  x: { name: 'X', cls: 'x', icon: '𝕏', blurb: 'Posts, photos and threads' },
};
const ORDER = ['whatsapp', 'facebook', 'instagram', 'x'];
const PALETTE = ['#0e7c66', '#2563eb', '#db2777', '#ea580c', '#7c3aed', '#0891b2', '#65a30d', '#475569'];
let S = null;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const badge = (p) => (PLAT[p] ? `<span class="badge ${PLAT[p].cls}">${PLAT[p].icon}</span>` : '<span class="badge page">•</span>');

if (/mac/i.test(navigator.platform)) {
  document.body.classList.add('mac');
  document.querySelectorAll('#kMod, .km').forEach((k) => (k.textContent = '⌘'));
}

function render() {
  if (!S) return;
  $('profileDot').style.background = S.profile.color;
  $('profileName').textContent = S.profile.name;
  $('panelBtn').classList.toggle('on', S.panelVisible);
  const active = S.tabs.find((t) => t.id === S.active);
  $('backBtn').disabled = !S.canBack;
  $('fwdBtn').disabled = !S.canForward;
  $('reloadBtn').disabled = !active;

  // One tab per platform (opened on first click), plus any extra tabs a site or RitPost opened.
  const first = {};
  const extra = [];
  for (const t of S.tabs) {
    if (t.platform && !first[t.platform]) first[t.platform] = t;
    else extra.push(t);
  }
  const html = ORDER.map((p) => {
    const t = first[p];
    const on = t && t.id === S.active;
    return `<button class="tab${on ? ' on' : ''}" data-plat="${p}" role="tab" aria-selected="${!!on}" title="${PLAT[p].name}${t ? '' : ' (open)'}">${badge(p)}<span>${PLAT[p].name}</span>${t && t.status === 'loading' ? '<span class="spin"></span>' : ''}</button>`;
  }).concat(
    extra.map((t) => `<button class="tab${t.id === S.active ? ' on' : ''}" data-tab="${t.id}" title="${esc(t.title)}">${badge(t.platform)}<span>${esc((t.title || '').slice(0, 22) || 'Tab')}</span><span class="close" data-close="${t.id}" title="Close">✕</span></button>`)
  );
  $('tabs').innerHTML = html.join('');

  const up = S.update;
  $('updateBtn').hidden = !up;
  if (up) {
    const pct = Math.round((up.progress || 0) * 100);
    $('updateBtn').textContent = up.state === 'downloading' ? `Downloading ${pct}%` : up.state === 'ready' ? `Install ${up.version}` : `Update to ${up.version}`;
    $('updateBtn').title = up.state === 'downloading' ? `Downloading RitPost ${up.version}…` : `RitPost ${up.version} is available. Click to update (profiles and sign-ins are kept).`;
    $('updateBtn').classList.toggle('busy', up.state === 'downloading');
    $('updateBtn').style.setProperty('--p', `${pct}%`);
  }

  // Welcome card where no site is shown.
  const w = $('welcome');
  w.hidden = !!active;
  w.style.left = `${S.panelVisible ? S.settings.panelWidth || 420 : 0}px`;
  $('cards').innerHTML = ORDER.map((p) => `<button class="card" data-open="${p}">${badge(p)}<span><b>${PLAT[p].name}</b><small>${PLAT[p].blurb}</small></span></button>`).join('');
  if (!$('sheet').hidden) renderSheet();
}

$('tabs').addEventListener('click', (e) => {
  const close = e.target.closest('[data-close]');
  if (close) return desk.invoke('closeTab', Number(close.dataset.close));
  const b = e.target.closest('.tab');
  if (!b) return;
  if (b.dataset.plat) desk.invoke('openPlatform', b.dataset.plat);
  else desk.invoke('activate', Number(b.dataset.tab));
});
$('tabs').addEventListener('auxclick', (e) => {
  const b = e.target.closest('[data-tab]');
  if (b && e.button === 1) desk.invoke('closeTab', Number(b.dataset.tab));
});
$('cards').addEventListener('click', (e) => {
  const b = e.target.closest('[data-open]');
  if (b) desk.invoke('openPlatform', b.dataset.open);
});
$('panelBtn').addEventListener('click', () => desk.invoke('togglePanel'));
$('backBtn').addEventListener('click', () => desk.invoke('nav', 'back'));
$('fwdBtn').addEventListener('click', () => desk.invoke('nav', 'forward'));
$('reloadBtn').addEventListener('click', () => desk.invoke('nav', 'reload'));
$('updateBtn').addEventListener('click', () => S?.update && S.update.state !== 'downloading' && desk.invoke('installUpdate'));
$('profileBtn').addEventListener('click', () => {
  const r = $('profileBtn').getBoundingClientRect();
  desk.invoke('profileMenu', Math.round(r.left), Math.round(r.bottom + 4));
});

// ─────────────── settings sheet ───────────────
function openSheet() {
  desk.invoke('overlay', true);
  $('sheet').hidden = false;
  renderSheet();
}
function closeSheet() {
  $('sheet').hidden = true;
  desk.invoke('overlay', false);
}
function renderSheet() {
  const st = S.settings;
  $('ver').textContent = `version ${S.version}`;
  $('sLogin').checked = !!st.startAtLogin;
  $('sTray').checked = st.closeToTray !== false;
  $('sNotes').checked = st.notifications !== false;
  $('sUpdates').checked = st.autoUpdate !== false;
  document.querySelectorAll('#sWidth button').forEach((b) => b.classList.toggle('on', Number(b.dataset.w) === Number(st.panelWidth || 420)));
  const focused = document.activeElement?.closest?.('#profiles');
  if (!focused) {
    $('profiles').innerHTML = S.profiles
      .map(
        (p) => `<li data-id="${p.id}">
        <div class="colors">${PALETTE.map((c) => `<button data-color="${c}" class="${c === p.color ? 'on' : ''}" style="background:${c}" title="Colour"></button>`).join('')}</div>
        <div class="fields"><input type="text" data-f="name" value="${esc(p.name)}" maxlength="40" aria-label="Profile name">
          ${p.id === S.profile.id ? `<input type="text" data-f="proxy" value="${esc(S.profile.proxy || '')}" placeholder="Proxy (optional), e.g. http://proxy.example.com:8080" aria-label="Proxy">` : ''}</div>
        <div class="acts">${p.id === S.profile.id ? '<span class="cur">This window</span>' : `<button class="btn sm" data-act="open">${p.open ? 'Show' : 'Open'}</button>`}${S.profiles.length > 1 ? '<button class="btn sm danger" data-act="delete">Delete</button>' : ''}</div>
      </li>`
      )
      .join('');
  }
  $('signouts').innerHTML = ORDER.map((p) => `<button class="btn" data-signout="${p}">${badge(p)} Sign out of ${PLAT[p].name}</button>`).join('');
}
$('settingsBtn').addEventListener('click', openSheet);
$('sheetClose').addEventListener('click', closeSheet);
$('sheet').addEventListener('click', (e) => e.target.id === 'sheet' && closeSheet());
document.addEventListener('keydown', (e) => e.key === 'Escape' && !$('sheet').hidden && closeSheet());
$('sLogin').addEventListener('change', (e) => desk.invoke('setting', 'startAtLogin', e.target.checked));
$('sTray').addEventListener('change', (e) => desk.invoke('setting', 'closeToTray', e.target.checked));
$('sNotes').addEventListener('change', (e) => desk.invoke('setting', 'notifications', e.target.checked));
$('sUpdates').addEventListener('change', (e) => desk.invoke('setting', 'autoUpdate', e.target.checked));
$('sWidth').addEventListener('click', (e) => {
  const b = e.target.closest('[data-w]');
  if (b) desk.invoke('setting', 'panelWidth', Number(b.dataset.w));
});
$('addProfile').addEventListener('click', async () => {
  const name = $('newProfile').value.trim();
  await desk.invoke('profileCreate', name);
  $('newProfile').value = '';
});
$('newProfile').addEventListener('keydown', (e) => e.key === 'Enter' && $('addProfile').click());
$('profiles').addEventListener('click', (e) => {
  const li = e.target.closest('li');
  if (!li) return;
  const id = li.dataset.id;
  const color = e.target.closest('[data-color]');
  if (color) return desk.invoke('profileUpdate', id, { color: color.dataset.color });
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'open') desk.invoke('profileOpen', id);
  if (act === 'delete') desk.invoke('profileDelete', id).catch((err) => alert(err.message));
});
$('profiles').addEventListener('change', (e) => {
  const li = e.target.closest('li');
  const f = e.target.dataset.f;
  if (li && f) desk.invoke('profileUpdate', li.dataset.id, { [f]: e.target.value });
});
$('signouts').addEventListener('click', (e) => {
  const b = e.target.closest('[data-signout]');
  if (b) desk.invoke('signOut', b.dataset.signout);
});
$('checkUpd').addEventListener('click', () => desk.invoke('checkUpdates'));
$('openData').addEventListener('click', () => desk.invoke('openData'));
$('quitBtn').addEventListener('click', () => desk.invoke('quit'));

desk.on((type, data) => {
  if (type === 'state') {
    S = data;
    render();
  }
  if (type === 'openSettings') openSheet();
});
desk.invoke('state').then((s) => {
  S = s;
  render();
});
