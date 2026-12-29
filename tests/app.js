/* Carrega o script do index.html num ambiente mínimo, com data fixa, para testar as contas sem navegador. */
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const FILE = process.env.GH_HTML || path.join(__dirname, '..', 'index.html');
const html = fs.readFileSync(FILE, 'utf8');
const code = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));

function app(opts) {
  opts = opts || {};
  const store = Object.assign({}, opts.store), els = {}, state = { now: Date.parse((opts.today || '2026-06-10') + 'T12:00:00') };
  const mk = () => ({ innerHTML: '', textContent: '', style: {}, value: '', dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {}, querySelector() { return null; }, querySelectorAll() { return []; }, focus() {}, setAttribute() {}, appendChild() {} });
  const get = k => els[k] || (els[k] = mk());
  class D extends Date { constructor(...a) { if (a.length) super(...a); else super(state.now); } static now() { return state.now; } }
  const ctx = {
    console, Intl, TextDecoder, Promise, Date: D, setTimeout() { return 0; }, clearTimeout() {}, setInterval() {},
    location: { hash: '', hostname: 'localhost', origin: 'http://localhost', pathname: '/' }, history: { replaceState() {} }, navigator: {},
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem(k, v) { if (opts.full) throw new Error('QuotaExceededError'); store[k] = String(v); },
      removeItem(k) { delete store[k]; }
    },
    document: {
      body: mk(), head: mk(), activeElement: null, addEventListener() {}, createElement: mk,
      querySelector: s => (/^#\w+$/.test(s) ? get(s.slice(1)) : null), querySelectorAll: () => [],
      /* só devolve campos que o teste preencheu */
      getElementById: id => (ctx.fields[id] || (/^(sync|toastw)$/.test(id) ? get(id) : null))
    },
    addEventListener() {}, scrollTo() {}, fields: {}
  };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(code, ctx);
  ctx.store = store; ctx.els = els;
  ctx.at = d => { state.now = Date.parse(d + 'T12:00:00'); };
  ctx.tick = ms => { state.now += ms || 1000; };
  ctx.set = o => { Object.keys(o).forEach(k => { ctx.fields[k] = typeof o[k] === 'boolean' ? { checked: o[k], value: '' } : { value: String(o[k]), checked: false }; }); };
  /* perfil pronto, sem orçamento nem renda */
  ctx.start = p => {
    ctx.S.p = ctx.normP(Object.assign({ onboard: true, game: false, name: 'Teste', cats: [{ id: 'mercado', name: 'Mercado', budget: 0, pay: 'pix' }] }, p));
    if (!p || !p.cash) ctx.S.p.cash = { bal: 1000, date: ctx.iso(ctx.todayN()), ts: state.now };
    ctx.S.m = {}; ctx.S.g = ctx.newGame(); ctx.render(); ctx.tick();
  };
  return ctx;
}
module.exports = { app };
