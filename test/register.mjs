import { register } from 'node:module';
register('./loader.mjs', import.meta.url);
const ctx = new Proxy({}, { get: (t, p) => (p === 'measureText' ? (s) => ({ width: String(s).length * 14 }) : p in t ? t[p] : () => ({ addColorStop() {} })), set: () => true });
globalThis.document = { createElement: () => ({ getContext: () => ctx, width: 0, height: 0 }) };
globalThis.location = { search: '', reload() { globalThis.__reloaded = true; } };
globalThis.window = globalThis;
globalThis.localStorage = { setItem() {} };
globalThis.Audio = class { constructor() { this.paused = true; } play() { return Promise.resolve(); } pause() {} };
