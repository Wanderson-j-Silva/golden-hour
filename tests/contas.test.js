'use strict';
const test = require('node:test'), assert = require('node:assert');
const { app } = require('./app.js');
const eq = assert.strictEqual;

test('valores em formato brasileiro', () => {
  const a = app();
  eq(a.num('R$ 1.234,56'), 1234.56); eq(a.num('1.600'), 1600); eq(a.num('12.5'), 12.5); eq(a.num('-30,10'), -30.1); eq(a.num('abc'), 0);
});
test('parcelas somam o valor exato', () => {
  const a = app();
  for (const [v, n] of [[100, 3], [0.05, 3], [1999.99, 12]]) eq(a.r2(a.parcels(v, n).reduce((s, x) => s + x, 0)), v);
});
test('compra no dia do fechamento cai na fatura seguinte', () => {
  const a = app(), c = { close: 5, due: 12 };
  eq(a.iso(a.dueFor(c, a.pn('2026-06-04'))), '2026-06-12'); eq(a.iso(a.dueFor(c, a.pn('2026-06-05'))), '2026-07-12');
  eq(a.iso(a.dueFor({ close: 28, due: 5 }, a.pn('2026-12-28'))), '2027-02-05');
});
test('ciclos se encaixam sem buraco', () => {
  const a = app(); let c = a.cycleOf({ cycleDay: 28 }, a.pn('2026-01-15'));
  for (let i = 0; i < 30; i++) { const n = a.cycleOf({ cycleDay: 28 }, c.e + 1); eq(n.s, c.e + 1); c = n; }
});
test('gasto no Pix baixa o saldo; no cartão, só na fatura', () => {
  const a = app(); a.start({ cards: [{ id: 'nu', name: 'Nubank', close: 5, due: 12 }] });
  a.addTx({ d: '2026-06-10', cat: 'mercado', amt: 100, pay: 'pix', n: 1 }); a.addTx({ d: '2026-06-10', cat: 'mercado', amt: 300, pay: 'c:nu', n: 3 });
  const C = a.compute(); eq(C.bal, 900); eq(C.days[C.days.length - 1], 600);
});

test('Pix agendado continua valendo depois de ajustar o saldo', () => {
  const a = app(); a.start(); a.addTx({ d: '2026-06-15', cat: 'mercado', amt: 200, pay: 'pix', n: 1 });
  a.at('2026-06-12'); a.S.p.cash = { bal: 1000, date: '2026-06-12', ts: a.Date.now() };
  a.at('2026-06-16'); eq(a.compute().bal, 800);
});
test('ajustar o saldo não some com conta atrasada', () => {
  const a = app({ today: '2026-06-08' }); a.start({ bills: [{ id: 'net', name: 'Internet', amount: 99, day: 10 }] });
  a.at('2026-06-14'); a.render(); eq(a.LC.pend.length, 1);
  a.balModal(); a.set({ b_v: '500' }); a.balSave();
  const C = a.compute(); eq(C.bal, 500); eq(C.pend.length, 1, 'a conta sumiu da lista'); eq(C.pend[0].lab, 'Internet');
});
test('excluir cartão não transforma compras antigas em saída da conta', () => {
  const a = app(); a.start({ cards: [{ id: 'nu', name: 'Nubank', close: 5, due: 12 }] });
  a.addTx({ d: '2026-06-10', cat: 'mercado', amt: 300, pay: 'c:nu', n: 1 });
  a.edOpen('card'); a.MD.list = []; a.edSave();
  const C = a.compute(); eq(C.bal, 1000); eq(C.days[C.days.length - 1], 700, 'a fatura em aberto precisa continuar na projeção');
});
test('mudar o vencimento do cartão mantém a fatura já paga', () => {
  const a = app({ today: '2026-06-01' }); a.start({ cards: [{ id: 'nu', name: 'Nubank', close: 5, due: 12 }] });
  a.addTx({ d: '2026-06-01', cat: 'mercado', amt: 300, pay: 'c:nu', n: 1 });
  a.at('2026-06-12'); a.S.p.paid['c:nu:2026-06-12'] = { ts: a.Date.now(), amt: 300 };
  a.edOpen('card'); a.set({ e_name_0: 'Nubank', e_close_0: 5, e_due_0: 15, e_limit_0: '', e_auto_0: false }); a.edSave();
  a.at('2026-06-16'); const C = a.compute(); eq(C.bal, 700); eq(C.pend.length, 0);
});
test('excluir categoria leva os lançamentos para Outros', () => {
  const a = app(); a.start({ cats: [{ id: 'mercado', name: 'Mercado', budget: 0, pay: 'pix' }, { id: 'x', name: 'Bar', budget: 100, pay: 'pix' }] });
  a.addTx({ id: 't1', d: '2026-06-10', cat: 'x', amt: 50, pay: 'pix', n: 1 });
  a.edOpen('cat'); a.MD.list = a.MD.list.slice(0, 1); a.edSave();
  eq(a.catName(a.findTx('t1').cat), 'Outros');
});
test('segunda fatura não relança as mesmas parcelas', () => {
  const a = app(); a.start({ cards: [{ id: 'nu', name: 'Nubank', close: 5, due: 12 }] });
  const fat = (i, ref) => { a.FX.rows = [Object.assign(a.mkRow({ n: a.pn('2026-03-02'), desc: 'LOJA X', amt: 50, p: { i, n: 10 } }, 'f' + i, null), { ref })]; a.FX.done = {}; a.fxParc(); };
  fat(3, '2026-06'); const antes = a.allTx().length; eq(antes, 1);
  a.at('2026-07-10'); fat(4, '2026-07'); eq(a.allTx().length, 1);
});
test('Assinaturas usa só assinaturas, como o texto promete', () => {
  const a = app(); a.start({ cards: [{ id: 'nu', name: 'Nubank', close: 5, due: 12 }] });
  const r = (d, v, ref) => Object.assign(a.mkRow({ n: a.pn(ref + '-02'), desc: d, amt: v }, ref, null), { ref });
  a.FX.rows = [r('NETFLIX', 40, '2026-05'), r('NETFLIX', 40, '2026-06'), r('CARREFOUR', 500, '2026-05'), r('CARREFOUR', 500, '2026-06')];
  a.fxRec(); eq(a.S.p.cats.find(c => c.id === 'assin').budget, 40);
});
test('apagar tudo apaga também as faturas lidas', () => {
  const a = app(); a.start(); a.FX.rows = [a.mkRow({ n: 1, desc: 'X', amt: 5 }, 'f', null)]; a.fxSave(); a.wipe();
  eq(a.store['gh.fx'], undefined); eq(a.FX.rows.length, 0);
});
test('avisa quando o aparelho não consegue salvar', () => {
  const a = app({ full: true }); a.start(); a.saveP(); assert.match(a.els.toastw.innerHTML, /não.*salv/i);
});
test('foto de backup não injeta HTML', () => {
  const a = app(); a.start({ photo: 'x)"><img src=x onerror=alert(1)>' }); assert.doesNotMatch(a.avatar(), /<img/);
});
test('aviso do banco de dezembro lido em janeiro', () => {
  const a = app({ today: '2027-01-02' }); a.start(); eq(a.parseNotice('Compra de R$ 32,90 em PADARIA dia 30/12').d, '2026-12-30');
});
test('estorno positivo na fatura abate do total', () => {
  const a = app(); eq(typeof a.fxSigns, 'function'); const r = a.fxSigns([a.mkRow({ n: 1, desc: 'Estorno LOJA', amt: 30 }, 'f', null)]); eq(r[0].amt, -30);
});

test('gasto anterior ao saldo informado pode ficar fora da conta', () => {
  const a = app(); a.start(); a.addTx({ d: '2026-06-08', cat: 'mercado', amt: 70, pay: 'pix', n: 1, inb: 1 }); eq(a.compute().bal, 1000);
  a.addTx({ d: '2026-06-08', cat: 'mercado', amt: 30, pay: 'pix', n: 1 }); eq(a.compute().bal, 970);
});
test('conta marcada como já paga ao ajustar o saldo não é descontada duas vezes', () => {
  const a = app({ today: '2026-06-08' }); a.start({ bills: [{ id: 'net', name: 'Internet', amount: 99, day: 10 }] });
  a.at('2026-06-14'); a.render(); a.balModal(); a.set({ b_v: '500', b_p_0: true }); a.balSave();
  const C = a.compute(); eq(C.bal, 500); eq(C.pend.length, 0);
});
test('pagar a conta que ficou atrasada baixa o saldo novo, mesmo após outro ajuste', () => {
  const a = app({ today: '2026-06-08' }); a.start({ bills: [{ id: 'net', name: 'Internet', amount: 99, day: 10 }] });
  a.at('2026-06-14'); a.render(); a.balModal(); a.set({ b_v: '500' }); a.balSave();
  a.at('2026-07-20'); a.S.p.paid['b:net:2026-06'] = { ts: a.Date.now(), amt: 99 }; eq(a.compute().bal, 401);
});
test('desfazer devolve o lançamento excluído', () => {
  const a = app(); a.start(); a.addTx({ id: 't1', d: '2026-06-10', cat: 'mercado', amt: 50, pay: 'pix', n: 1 });
  const u = a.undoTo(a.snap()); a.delTx('t1'); eq(a.compute().bal, 1000); u(); eq(a.compute().bal, 950);
});
test('sequência aceita um dia esquecido por semana, não dois', () => {
  const a = app(); a.start(); const t = a.todayN();
  [0, 1, 3, 4].forEach(i => { a.S.g.days[a.iso(t - i)] = 1; }); /* 10/06/2026 é quarta; faltou a segunda */
  eq(a.streak(), 4); delete a.S.g.days[a.iso(t - 3)]; eq(a.streak(), 2);
});
test('dados corrompidos voltam da cópia do dia e o original é guardado', () => {
  const a = app(); a.start(); a.addTx({ d: '2026-06-10', cat: 'mercado', amt: 50, pay: 'pix', n: 1 });
  const b = app({ store: { 'sobra.v1': a.store['sobra.v1'] } });
  const c = app({ store: { 'sobra.v1': '{quebrado', 'gh.bak': b.store['gh.bak'] } });
  eq(c.S.p.onboard, true); eq(c.allTx().length, 1); eq(c.store['sobra.v1.erro'], '{quebrado');
});
test('dados salvos pela versão anterior abrem com o mesmo saldo', () => {
  const p = { onboard: true, name: 'A', cash: { bal: 1000, date: '2026-06-01', ts: 1 }, cats: [{ id: 'm', name: 'M', budget: 300, pay: 'pix' }], cards: [{ id: 'nu', name: 'Nu', close: 5, due: 12 }] };
  const a = app({ store: { 'sobra.v1': JSON.stringify({ p, g: { xp: 40 }, m: { '2026-06': { u: 1, list: [{ id: 'a', d: '2026-06-02', cat: 'm', amt: 120.5, pay: 'pix', n: 1, ts: 5 }] } } }) } });
  eq(a.LC.bal, 879.5); eq(a.S.g.xp, 40);
});
test('extrato: compara o ciclo no mesmo ponto e busca sem acento', () => {
  const a = app(); a.start({ cycleDay: 1 });
  [['2026-05-01', 10], ['2026-05-05', 100], ['2026-05-25', 900], ['2026-06-05', 150]].forEach(x => a.addTx({ d: x[0], desc: 'Pão ' + x[1], cat: 'mercado', amt: x[1], pay: 'pix', n: 1 }));
  a.render(); const c = a.cycAt(0), p = a.cycAt(1);
  eq(a.cycSum(a.LC.txs, c, a.LC.today).tot, 150); eq(a.cycSum(a.LC.txs, p, p.s + a.LC.today - c.s).tot, 110);
  a.EX.q = 'pao 900'; eq(a.exRows(a.LC).length, 1); a.EX.q = '100,00'; eq(a.exRows(a.LC).length, 1);
});
test('CSV não deixa descrição virar fórmula', () => {
  const a = app(); a.start(); assert.match(a.csvOf([{ d: '2026-06-10', desc: '=1+1', cat: 'mercado', pay: 'pix', amt: 5, n: 1 }]), /"'=1\+1"/);
});
test('agenda gera um evento por conta manual, sem as automáticas', () => {
  const a = app(); a.start({ bills: [{ id: 'n', name: 'Net, fibra', amount: 99, day: 20 }, { id: 'z', name: 'Auto', amount: 10, day: 20, auto: true }] });
  const i = a.icsOf(a.compute()); eq(i.n, 3); assert.match(i.txt, /SUMMARY:Pagar Net\\, fibra\r\n/); assert.doesNotMatch(i.txt, /Auto/);
});
test('todas as telas abrem com e sem valores ocultos', () => {
  const a = app(); a.start({ game: true, reserve: 100, cards: [{ id: 'nu', name: 'Nubank', close: 5, due: 12, limit: 900 }], cats: [{ id: 'mercado', name: 'Mercado', budget: 300, pay: 'c:nu' }], debts: [{ id: 'd', kind: 'parc', name: 'E', inst: 50, n: 5, first: '2026-07-01', rate: 2 }], goals: [{ id: 'g', name: 'G', target: 500, saved: 10, date: '2027-01' }] });
  a.addTx({ d: '2026-06-10', cat: 'mercado', amt: 50, pay: 'c:nu', n: 2 });
  for (const h of [false, true]) for (const v of ['hoje', 'ext', 'proj', 'metas', 'fat', 'voce']) { a.HIDE = h; a.S.view = v; a.render(); assert.doesNotMatch(a.els.app.innerHTML, /undefined|NaN|Infinity/, v); }
});
test('contas marcadas como pagas aparecem nos últimos lançamentos', () => {
  const a = app(); a.start({ bills: [{ id: 'n', name: 'Internet', amount: 99, day: 20 }], events: [{ id: 'e', name: 'Restituição', amt: 300, date: '2026-06-09' }], debts: [{ id: 'd', kind: 'parc', name: 'Empréstimo', inst: 50, n: 5, first: '2026-06-15' }] });
  a.S.p.paid = { 'b:n:2026-06': { ts: 3, amt: 101 }, 'e:e': { ts: 2 }, 'd:d:0': { ts: 1 }, 'b:apagada:2026-06': { ts: 4 } };
  eq(JSON.stringify(a.paidRows().map(r => [r.lab, r.amt, r.inc, a.iso(r.d)])), JSON.stringify([['Internet', 101, false, '2026-06-20'], ['Restituição', 300, true, '2026-06-09'], ['Empréstimo 1/5', 50, false, '2026-06-15']]));
  a.render(); assert.match(a.els.app.innerHTML, /Conta paga · 20\/06/);
});
