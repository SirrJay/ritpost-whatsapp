'use strict';
/*
 * Preload for RitPost's own pages (panel, background, Studio editor, window header).
 * These pages are local files served from rp://app, never remote content.
 */
const { ipcRenderer } = require('electron');
const makeChrome = require('./chrome-shim.js');

const ctx = ipcRenderer.sendSync('rp:ctx') || { kind: 'page' };
const handlers = [];
ipcRenderer.on('rp:event', (_e, type, data) => handlers.forEach((h) => h(type, data)));
const transport = {
  invoke: (method, ...args) => ipcRenderer.invoke('rp:api', method, ...args),
  on: (fn) => handlers.push(fn),
};

if (ctx.kind !== 'shell') {
  Object.defineProperty(window, 'chrome', { value: makeChrome(transport, ctx), configurable: true, writable: true });
}
if (ctx.kind === 'bg') {
  // background.js calls importScripts(); bg.html already loads those files with <script> tags.
  window.importScripts = () => {};
  window.addEventListener('load', () => ipcRenderer.invoke('rp:api', 'bg.ready'));
}
if (ctx.kind === 'shell' || ctx.kind === 'panel') {
  const deskHandlers = [];
  ipcRenderer.on('rp:desk-event', (_e, type, data) => deskHandlers.forEach((h) => h(type, data)));
  window.rpDesktop = {
    ctx,
    invoke: (method, ...args) => ipcRenderer.invoke('rp:desk', method, ...args),
    on: (fn) => deskHandlers.push(fn),
  };
}
