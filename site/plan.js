// The scheduler. Pure functions over the saved state S; dates are local 'YYYY-MM-DD' strings.
if (typeof require !== 'undefined' && typeof SUBS === 'undefined') Object.assign(globalThis, require('./data.js'));
const two = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
const parseD = s => { const [a, b, c] = s.split('-').map(Number); return new Date(a, b - 1, c, 12); };
const addD = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffD = (a, b) => Math.round((parseD(b) - parseD(a)) / 864e5);
const uid = () => Math.random().toString(36).slice(2, 9);
// Revision gaps grow as memory gets stronger. A finished chapter then repeats every 60 days until the boards.
const REV = [1, 3, 7, 14, 30], START = '2026-12-24', BOARDS = '2028-03-01';
const revDates = (d, list = REV, on = false) => { const o = list.slice(); if (on) for (let n = 90; addD(d, n) < BOARDS; n += 60) o.push(n); return o.filter(n => addD(d, n) < BOARDS).map(n => ({ n, due: addD(d, n), done: null })); };
// Public holidays in Tamil Nadu, treated as days without school unless she changes one.
const HOLS = '2026-12-25 2027-01-01 2027-01-15 2027-01-16 2027-01-17 2027-01-22 2027-01-26 2027-03-10 2027-03-26 2027-04-14 2027-05-17 2027-10-02 2027-10-08 2027-10-09 2027-10-28 2027-12-25 2028-01-01 2028-01-15 2028-01-16 2028-01-17 2028-01-26'.split(' ');
let DAYS = {}, FLOW = {}, TREND = null; // FLOW: her own shape for a day (when she's free, meals, outings), made in flow.js
// Nothing but study in the week before a test: the first test or paper within seven days of d.
const testNear = (S, d) => S.tests.filter(t => t.got == null && t.date >= d && t.date <= addD(d, 7)).sort((a, b) => a.date < b.date ? -1 : 1)[0] || null;
const useDays = S => { DAYS = S.days; FLOW = S.flow || {}; const q = S.tr && S.tr.slot; TREND = q && (q.end || !testNear(S, q.d)) ? q : null; };
// Exercises per Maths chapter and sections per Physics unit where they could be confirmed. She sets the rest once.
const PARTS = { M: [8, 9, 7, 6, 6, 10, 10, 8, 10, 9, 6, 3], P: [9, 7] };
const partList = (s, no, n) => Array.from({ length: n }, (_, i) => no + '.' + (i + 1));
const mapWord = s => s === 'M' ? 'Exercise' : 'Till';
function upgrade(S) {
  if (!(S.v >= 3)) for (const d in S.plans || {}) S.plans[d].items = S.plans[d].items.filter(i => i.done || !i.flex);
  for (const k of ['tasks', 'exams']) S[k] = S[k] || []; S.tr = S.tr || {}; for (const k of ['fix', 'days', 'caps', 'flow']) S[k] = S[k] || {}; useDays(S);
  for (const id in S.chapters) { const c = S.chapters[id], no = +chNo(id); if (!c.pd) { c.pd = {}; const n = (PARTS[c.s] || [])[no - 1]; c.parts = n ? partList(c.s, no, n) : []; } }
  if (!(S.v >= 4)) { const now = S.last || START;
    for (const id in S.chapters) { const c = S.chapters[id]; if (c.d && c.d.read && c.d.book && c.d.test && !c.cdone) { c.cdone = now; c.crevs = revDates(now, REV, true); } }
    for (const d in S.plans || {}) S.plans[d].items = S.plans[d].items.filter(i => i.done || !/^stage/.test(i.key));
    for (const k in S.fix) if (/^stage/.test(k)) delete S.fix[k];
    for (const t of S.topics) { Object.assign(t, spot(S, t.s, t.text, t.ch)); t.revs = t.revs.filter(q => q.done || q.n <= 30); if (t.done) markParts(S, t, t.done); }
    for (const t of S.tasks) if (t.s) { Object.assign(t, spot(S, t.s, t.title)); if (t.done) { const u = taskUnit(S, t, t.done); u.revs.forEach(q => { if (q.due < now) q.done = 'skip'; }); } } }
  S.v = 4; return S; }
// Reads "exercise 1.1" or "till 2.4" out of what she typed, and finds the chapter it belongs to.
function spot(S, s, text, ch) { const m = String(text || '').match(/(\d{1,2})\.(\d{1,2})/), till = /\b(till|until|up ?to|upto)\b/i.test(text || ''), o = { ch: ch || null, part: null, till: false }; if (m && S.chapters[s + m[1]] && (!ch || ch === s + m[1])) { o.ch = s + m[1]; o.part = m[1] + '.' + m[2]; o.till = till; } else { const c = String(text || '').match(/\b(?:chapter|unit|ch)\s*(\d{1,2})\b/i); if (!ch && c && S.chapters[s + c[1]]) o.ch = s + c[1]; } return o; }
const minor = p => +String(p).split('.')[1];
function markParts(S, t, date) { const c = S.chapters[t.ch]; if (!c || !t.part) return; for (const p of c.parts) if (p === t.part || t.till && minor(p) <= minor(t.part)) if (!c.pd[p]) c.pd[p] = { d: date, t: t.id }; }
const unmark = (S, id) => { for (const k in S.chapters) { const pd = S.chapters[k].pd; for (const p in pd) if (pd[p].t === id) delete pd[p]; } };
// Finished work becomes a unit that revision follows.
function taskUnit(S, t, date) { const u = { id: 'u' + t.id, s: t.s, ch: t.ch || null, text: t.title, part: t.part || null, till: !!t.till, on: date, min: 0, own: 1, done: date, revs: t.nr ? [] : revDates(date, t.rv || REV) }; S.topics = S.topics.filter(x => x.id !== u.id); S.topics.push(u); markParts(S, u, date); return u; }
function finishPart(S, id, part, date) { const c = S.chapters[id], till = c.s !== 'M', u = { id: uid(), s: c.s, ch: id, text: mapWord(c.s) + ' ' + part, part, till, on: date, min: 0, map: 1, done: date, revs: revDates(date) }; S.topics.push(u); if (c.pd[part]) delete c.pd[part]; markParts(S, u, date); if (!c.on || c.on > date) c.on = date; if (c.need != null) c.need = Math.max(15, c.need - 45); return u; }
function finishChapter(S, id, date) { const c = S.chapters[id]; c.cdone = date; c.crevs = date ? revDates(date, REV, true) : []; if (date && !c.on) c.on = date; }
// A newer "till 2.4" covers an older "till 2.3", and a repeat of the same part replaces the first one.
function covered(t, group) { return !!t.part && group.some(o => o !== t && o.done && o.part && (o.part === t.part && o.till === t.till ? (o.done > t.done || o.done === t.done && group.indexOf(o) > group.indexOf(t)) : o.till && minor(o.part) >= minor(t.part) && (t.till || t.s !== 'M'))); }
function live(S) { const by = {}; for (const t of S.topics) (by[t.ch] = by[t.ch] || []).push(t); return t => { if (!t.done || t.ch && S.chapters[t.ch] && S.chapters[t.ch].cdone) return null; const q = t.revs.find(q => !q.done); return q && !covered(t, by[t.ch]) ? q : null; }; }

function freshState(today) {
  const S = { v: 4, city: 'Runway 28', tasks: [], exams: [], fix: {}, days: {}, caps: {}, flow: {}, topics: [], tests: [], mistakes: [], plans: {}, chapters: {},
    set: { school: 210, sat: 270, sun: 540, finish: '2027-08-31', detail: 'auto' }, made: today, backup: null };
  for (const s in SUBS) SUBS[s].ch.forEach((n, i) => S.chapters[s + (i + 1)] = { s, n, on: null, m: { read: 0, book: 0, test: 0 }, d: {} });
  for (const s in SUBS) S.chapters[s + 1].on = START; useDays(S);
  return S;
}
const chIds = (S, s) => Object.keys(S.chapters).filter(k => S.chapters[k].s === s);
const chNo = id => id.replace(/^\D+/, '');
const chDone = c => !!c.cdone;
const chLeft = c => c.cdone ? 0 : c.need != null ? Math.max(15, c.need) : c.parts && c.parts.length ? Math.max(30, c.parts.filter(p => !c.pd[p]).length * 45) : 180;
const chPct = c => c.cdone ? 100 : c.parts && c.parts.length ? Math.round(95 * c.parts.filter(p => c.pd[p]).length / c.parts.length) : 0;
const nextPart = c => (c.parts || []).find(p => !c.pd[p]);
const isPCM = s => !!(SUBS[s] && SUBS[s].pcm);
const dayType = d => DAYS[d] || (HOLS.includes(d) ? 'sun' : null) || ['sun', 'school', 'school', 'school', 'school', 'school', 'sat'][parseD(d).getDay()];
const capFor = (S, d) => (S.plans[d] && S.plans[d].cap != null) ? S.plans[d].cap : S.caps[d] != null ? S.caps[d] : S.set[dayType(d)];
const hm = m => { const h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + r + ' min' : '') : r + ' min'; };
const clock = m => { const h = Math.floor(m / 60) % 24; return ((h + 11) % 12 + 1) + ':' + two(m % 60) + (h < 12 ? ' am' : ' pm'); };
const inDays = n => n === 0 ? 'today' : n === 1 ? 'tomorrow' : 'in ' + n + ' days';

function testLoad(S, t, date) {
  const days = diffD(date, t.date), left = t.chs.reduce((a, id) => a + (S.chapters[id] ? chLeft(S.chapters[id]) : 0), 0);
  const done = t.chs.filter(id => S.chapters[id] && chDone(S.chapters[id])).length;
  return { days, left, done, all: t.chs.length, per: days > 0 ? Math.ceil(left / days / 5) * 5 : left, pct: t.chs.length ? Math.round(t.chs.reduce((a, id) => a + chPct(S.chapters[id]), 0) / t.chs.length) : 0 };
}

// Exams: several papers under one name. Papers are ordinary tests that share an exam id.
const papersOf = (S, e) => S.tests.filter(t => t.exam === e.id).sort((a, b) => a.date < b.date ? -1 : 1);
function examNow(S, date) { for (const e of S.exams) { const P = papersOf(S, e); if (!P.length) continue; const a = P[0].date, z = P[P.length - 1].date; if (date >= addD(a, -1) && date <= z) return { e, P, next: P.find(p => p.date > date) || null, on: true }; if (date > z && date <= addD(z, 10)) return { e, P, after: true }; } return null; }
function prepNeed(S, t, date) { const L = testLoad(S, t, date), e = t.exam && S.exams.find(e => e.id === t.exam); if (!e) return L.days >= 1 && L.days <= 21 ? L.per : 0;
  if (L.days < 1 || date < (e.from || START)) return 0; const P = papersOf(S, e), a = P[0].date, i = P.indexOf(t); if (date >= addD(a, -1)) { const n = P.find(p => p.date > date); return n && n.date === t.date ? L.per : 0; }
  const gap = i ? diffD(P[i - 1].date, t.date) - 1 : 0, pre = Math.max(L.left * .4, L.left - gap * 180), days = Math.max(1, diffD(date, a) - 1); return Math.ceil(pre / days / 5) * 5; }
function examFit(S, e, today) { const P = papersOf(S, e); if (!P.length) return null; const from = e.from > today ? e.from : today, z = P[P.length - 1].date, seen = {}; let need = 0, have = 0, n = 0; for (const p of P) if (p.date > today) for (const id of p.chs) if (!seen[id] && S.chapters[id]) { seen[id] = 1; need += chLeft(S.chapters[id]); } for (let d = from; d < z; d = addD(d, 1)) { have += capFor(S, d) * .85; n++; } have = Math.round(have); return { need, have, days: n, short: Math.max(0, need - have), from, extra: n ? Math.ceil(Math.max(0, need - have) / n / 15) * 15 : 0 }; }
function candidates(S, date) {
  if (date < START) return [];
  const out = [], push = o => out.push(o), fixed = k => S.fix[k] && S.fix[k].d === date;
  for (const t of S.tasks) { if (t.done || t.on > date) continue; const miss = t.miss || t.on < date;
    push({ key: 'own:' + t.id, s: t.s, min: t.min, title: t.title, kind: miss ? 'Moved here' : 'Your plan', pr: 150, must: 1, at: t.on === date ? t.at : null, by: t.by, why: miss ? 'You missed this earlier.' : t.by ? 'Finish by ' + parseD(t.by).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }) + '.' : 'You added this.' }); }
  const liveRev = live(S), X = examNow(S, date), revs = [];
  for (const t of S.topics) {
    const p = isPCM(t.s), age = diffD(t.on, date);
    if (age < 0) continue;
    const name = t.text || (S.chapters[t.ch] || {}).n || SUBS[t.s].n;
    if (!t.done) push({ key: 'learn:' + t.id, s: t.s, min: t.min, title: name, kind: age ? 'Backlog' : 'Taught today',
      pr: age ? (p ? 74 : 46) + Math.min(age, 12) * 2 : (p ? 110 : 58),
      why: age ? 'Left over from ' + age + (age > 1 ? ' days' : ' day') + ' ago.' : p ? 'Taught today, so it gets finished today.' : 'Taught today.' });
    else {
      const r = liveRev(t);
      if (r && (r.due <= date || fixed('rev:' + t.id + ':' + r.n))) revs.push({ key: 'rev:' + t.id + ':' + r.n, s: t.s, min: t.till ? 30 : p ? 20 : 15, title: name, kind: 'Day ' + r.n + ' revision', due: r.due,
        pr: 80 + Math.min(10, diffD(r.due, date)) * 3, why: 'Quick reread, then solve it without the book.' });
    }
  }
  for (const id in S.chapters) { const c = S.chapters[id]; if (!c.cdone) continue; const r = (c.crevs || []).find(r => !r.done); if (r && (r.due <= date || fixed('crev:' + id + ':' + r.n))) revs.push({ key: 'crev:' + id + ':' + r.n, s: c.s, min: 60, title: c.n, kind: 'Chapter revision, day ' + r.n, due: r.due, pr: 82 + Math.min(10, diffD(r.due, date)) * 3, why: 'The whole chapter in one hour. Start with what you remember.' }); }
  // During exams only the next paper's subject is revised. Afterwards the rest returns a few at a time.
  let R = revs; if (X && X.on) R = revs.filter(o => fixed(o.key) || X.next && o.s === X.next.s); else if (X && X.after) { const late = revs.filter(o => o.due < date).sort((a, b) => a.due < b.due ? -1 : 1); R = revs.filter(o => fixed(o.key) || o.due >= date || late.indexOf(o) < 3); }
  R.forEach(push);
  for (const t of S.tests) {
    const L = testLoad(S, t, date);
    const per = t.got != null ? 0 : prepNeed(S, t, date); if (L.days < 1 || t.got != null || !t.exam && L.days > 21) continue;
    const p = isPCM(t.s), b = (p ? 92 : 78) + Math.max(0, 14 - L.days) * 2;
    if (L.days === 1) push({ key: 'final:' + t.id, s: t.s, min: 45, title: 'Final pass for ' + t.name, kind: 'Test tomorrow', pr: 130, why: 'Formulas, your mistakes, then sleep.' });
    let got = 0; const low = (S.exams.find(e => e.id === t.exam) || {}).low || [];
    for (const id of t.chs.slice().sort((a, b) => low.includes(a) - low.includes(b))) { const c = S.chapters[id]; if (!c || c.cdone || got >= per) continue;
      const m = Math.min(60, Math.max(30, Math.min(chLeft(c), per - got))), np = nextPart(c); got += m;
      push({ key: 'prep:' + id, s: t.s, min: m, title: c.n + (np ? ', from ' + np : ''), kind: 'For the ' + (t.exam ? 'exam' : 'test'), pr: b, why: t.name + ' is ' + inDays(L.days) + '.' }); }
    if (!L.left && L.days > 1 && L.days <= 7) push({ key: 'mock:' + t.id, s: t.s, min: 40, title: 'Mixed problems for ' + t.name, kind: 'Test practice', pr: b - 8, why: 'Chapters are done. Now make them fast.' });
  }
  for (const s in SUBS) { const due = S.mistakes.filter(m => m.s === s && !m.fixed && m.due <= date);
    if (due.length) push({ key: 'mis:' + s, s, min: Math.min(30, 10 * due.length), title: due.length === 1 ? 'Redo 1 mistake' : 'Redo ' + due.length + ' mistakes', kind: 'Mistakes', pr: 77, ids: due.map(m => m.id), why: 'Get these right before a test asks them again.' }); }
  const have = new Set(out.map(o => o.key));
  for (const k in S.fix) if (S.fix[k].d === date && !have.has(k)) { const [a, b, c] = k.split(':'), ch = S.chapters[b];
    if (a === 'prep' && ch && !ch.cdone) { const np = nextPart(ch); push({ key: k, s: ch.s, min: Math.min(60, chLeft(ch)), title: ch.n + (np ? ', from ' + np : ''), kind: 'Your hour', pr: 90, why: 'You added this.' }); }
    if (a === 'prac') push({ key: k, s: b, min: 45, title: 'Mixed problems', kind: 'Practice', pr: 90, why: 'You added this.' }); }
  for (const o of out) { const f = S.fix[o.key]; if (!f) continue; if (f.d > date) o.hide = 1; else { o.must = 1; o.pr = Math.max(o.pr, 140); if (f.d === date) { o.at = f.at; if (f.min) o.min = f.min; } if (f.miss || f.d < date) { o.why = 'You missed this earlier.'; o.moved = 1; } if (f.cu) { o.why = 'Part of your catch-up plan.'; o.moved = 0; } } }
  const seen = {};
  return out.filter(o => !o.hide).sort((a, b) => b.pr - a.pr).filter(o => !seen[o.key] && (seen[o.key] = 1));
}
function filler(S, s, min, date, used) {
  const cur = chIds(S, s).filter(id => S.chapters[id].on && S.chapters[id].on <= date && !chDone(S.chapters[id]));
  for (const id of cur) if (!used['prep:' + id]) { const np = nextPart(S.chapters[id]); return { key: 'prep:' + id, s, min: Math.max(15, Math.min(min, chLeft(S.chapters[id]))), title: S.chapters[id].n + (np ? ', from ' + np : ''), kind: 'Your hour', pr: 50 }; }
  if (used['prac:' + s]) return null;
  return { key: 'prac:' + s, s, min, title: 'Mixed problems', kind: 'Practice', pr: 48 };
}
const RANK = k => k.moved || k.kind === 'Moved here' ? .5 : /^own/.test(k.key) ? 1.5 : /^final/.test(k.key) ? 0 : k.kind === 'Taught today' ? 1 : /^(prep|mock)/.test(k.key) ? 2 : /^learn/.test(k.key) ? 3 : /^mis/.test(k.key) ? 4 : /^c?rev/.test(k.key) ? 5 : 3;

// keep: items already done or edited by her. skip: things she moved off today.
function buildPlan(S, date, keep = [], skip = {}, now = null, rhythm = 'early') {
  const items = keep.slice(), used = {}, moved = []; if (date < START) return { items, moved };
  items.forEach(i => used[i.key] = 1); for (const k in S.fix) if (S.fix[k].d > date) used[k] = 1;
  const doneMin = items.reduce((a, i) => a + (i.done ? i.min : 0), 0), hard = roomLeft(S, date, now, rhythm), cap = capFor(S, date), off = cap - doneMin <= 0 && !cap;
  let total = items.reduce((a, i) => a + (i.done ? 0 : i.min), 0), room = Math.max(0, Math.min(cap - doneMin, hard));
  const sumOf = s => items.filter(i => i.s === s).reduce((a, i) => a + i.min, 0);
  const put = o => { items.push(o); used[o.key] = 1; total += o.min; };
  const cand = off ? [] : candidates(S, date).filter(o => !used[o.key] && !skip[o.key]);
  // Work she booked or missed, and PCM taught that day, may run past the usual finish.
  for (const o of cand) if ((o.must || o.pr >= 110 && isPCM(o.s)) && total + o.min <= hard) put(o);
  const own = items.reduce((a, i) => a + (/^own/.test(i.key) && !i.done ? i.min : 0), 0), roomF = Math.min(hard, room + Math.min(60, own));
  const floor = Math.min(60, Math.floor((room + doneMin) / 3 / 5) * 5);
  const order = PCM.slice().sort((a, b) => (cand.find(o => o.s === b) || { pr: 0 }).pr - (cand.find(o => o.s === a) || { pr: 0 }).pr);
  for (const s of order) {
    for (const o of cand) if (o.s === s && !used[o.key] && sumOf(s) < floor && total + o.min <= Math.min(hard, roomF + 10)) put(o);
  }
  for (const o of cand) if (!used[o.key]) { if (total + o.min <= room) put(o); else moved.push(o); }
  const idx = new Map(items.map((i, n) => [i, n])), sr = {}; items.forEach(i => { const r = RANK(i); sr[i.s] = Math.min(sr[i.s] == null ? 9 : sr[i.s], r); });
  const so = Object.keys(SUBS);
  items.sort((a, b) => (keep.includes(a) && keep.includes(b)) ? idx.get(a) - idx.get(b) : (b.done ? 1 : 0) - (a.done ? 1 : 0) || RANK(a) - RANK(b) || so.indexOf(a.s) - so.indexOf(b.s) || b.pr - a.pr);
  items.forEach(i => { i.id = i.id || uid(); });
  const end = moved.filter(o => !o.flex); return { items, moved: end.map(o => ({ key: o.key, s: o.s, title: o.title, kind: o.kind, min: o.min, why: moveWhy(o) })) };
}
const moveWhy = o => /^c?rev/.test(o.key) ? 'A revision can slip one day safely.' : !isPCM(o.s) ? 'It isn\'t PCM, so it can wait a day.' : o.kind === 'Backlog' ? 'Today\'s topics come first. Backlog gets the next free space.' : 'The day is already full.';

const startOf = (d, now) => { const base = FLOW[d] && FLOW[d].start != null ? FLOW[d].start : { school: 1050, sat: 990, sun: 540 }[dayType(d)]; return now == null ? base : Math.max(base, Math.ceil(now / 5) * 5); };
const breaksFor = (d, rhythm) => FLOW[d] && FLOW[d].breaks ? FLOW[d].breaks : dayType(d) === 'sun' ? [[660, 20, 'Music break'], [780, 60, 'Cook something, then lunch'], [960, 45, 'Go out, or do nothing at all'], [1110, 20, 'Snack and music'], [1200, 45, 'Dinner']]
  : rhythm === 'long' ? [[1260, 40, 'Dinner']] : [[1170, 45, 'Early dinner']];
const trendOn = d => TREND && TREND.d === d ? [[TREND.at, TREND.min]] : [];
const awayFor = d => (FLOW[d] && FLOW[d].away || []).concat(TREND && TREND.d === d ? [[TREND.at, TREND.min, 'Weekly trends']] : []);
const USUAL = 1380; // 11 pm. Full days may run to midnight, or 1 am the night before a test.
const latest = (S, d) => S.tests.some(t => t.got == null && t.date === addD(d, 1)) ? 1500 : 1440;
function roomLeft(S, d, now, rhythm) { let t = startOf(d, now), b = 0; for (const [at, len] of breaksFor(d, rhythm)) if (at >= t - 10) b += len; for (const [at, len] of awayFor(d)) b += Math.max(0, at + len - Math.max(at, t)); return Math.max(0, latest(S, d) - t - b); }
// Gives each unfinished item a start time. Items with their own time stay put and the rest flow around them.
function timeline(items, d, rhythm, now) {
  let t = startOf(d, now); const br = breaksFor(d, rhythm).filter(b => b[0] >= t - 10), out = [], fixed = [], floor = now == null ? 0 : Math.ceil(now / 5) * 5;
  items.filter(i => !i.done && i.at != null).sort((a, b) => a.at - b.at).forEach(i => { const on = i.fz && now != null && i.at <= now && now < i.at + i.min, at = on ? i.at : Math.max(i.at, floor, fixed.length ? fixed[fixed.length - 1].e : 0); fixed.push({ i, at, e: at + i.min }); });
  for (const [at, min, label] of awayFor(d)) if (at + min > t) fixed.push({ rest: label, at, min, e: at + min }); fixed.sort((a, b) => a.at - b.at);
  const clear = (x, m) => { for (let g = 0; g < 40; g++) { const f = fixed.find(f => x < f.e && x + m > f.at); if (!f) return x; x = f.e; } return x; };
  for (const i of items) { if (i.done) { out.push({ i }); continue; } if (i.at != null) continue;
    while (br.length && t + i.min / 2 >= br[0][0]) { const b = br.shift(); t = clear(t, b[1]); out.push({ rest: b[2], at: t, min: b[1] }); t += b[1]; }
    t = clear(t, i.min); out.push({ i, at: t }); t += i.min; }
  fixed.forEach(f => out.push(f.i ? { i: f.i, at: f.at } : { rest: f.rest, at: f.at, min: f.min, away: 1 }));
  if (now == null || br.length) for (const b of br) if (/inner/.test(b[2]) || FLOW[d]) { const x = clear(Math.max(b[0], 0), b[1]); if (!out.some(o => o.at != null && x < o.at + (o.min || o.i.min) && x + b[1] > o.at)) out.push({ rest: b[2], at: x, min: b[1] }); }
  out.sort((a, b) => (a.at == null ? -1 : a.at) - (b.at == null ? -1 : b.at));
  return { rows: out, end: out.reduce((m, o) => o.i && !o.i.done ? Math.max(m, o.at + o.i.min) : m, 0) };
}

function complete(S, it, date, on = true) {
  const [k, a, b] = it.key.split(':'); it.done = on ? date : null; if (on) delete S.fix[it.key];
  if (k === 'own') { const t = S.tasks.find(t => t.id === a); if (t) { t.done = on ? date : null; if (t.s) { if (on) taskUnit(S, t, date); else { S.topics = S.topics.filter(x => x.id !== 'u' + t.id); unmark(S, 'u' + t.id); } } } }
  if (k === 'learn') { const t = S.topics.find(t => t.id === a); if (!t) return; t.done = on ? date : null; t.revs = on ? revDates(date, t.rv || REV) : []; if (on) markParts(S, t, date); else unmark(S, t.id); }
  if (k === 'rev' || k === 'crev') { const h = k === 'rev' ? S.topics.find(t => t.id === a) : S.chapters[a]; if (!h) return; doRev(h.revs && k === 'rev' ? h.revs : h.crevs || [], b, date, on); }
  if (k === 'prep') { const c = S.chapters[a]; if (c) c.need = Math.max(0, (on || c.need != null ? c.cdone ? 0 : c.need != null ? c.need : chLeft(c) : chLeft(c)) + (on ? -it.min : it.min)); }
  if (k === 'mis') (it.ids || []).forEach(id => { const m = S.mistakes.find(m => m.id === id); if (!m) return; if (on) { m.prev = [m.step, m.due, m.fixed]; bumpMistake(m, true, date); } else if (m.prev) [m.step, m.due, m.fixed] = m.prev; });
}
function doRev(revs, n, date, on) { const r = revs.find(r => r.n == n); if (!r) return; r.done = on ? date : null; if (on) for (const q of revs) if (!q.done && q.due <= addD(date, 1)) q.due = addD(date, 2); }
function bumpMistake(m, right, date) { if (right) { m.step = (m.step || 0) + 1; if (m.step >= 3) m.fixed = date; else m.due = addD(date, [3, 7, 21][m.step]); } else { m.step = 0; m.due = addD(date, 1); m.fixed = null; } }

// PCM subjects with nothing on a day. She is offered these; they are never added for her.
const missingPCM = items => PCM.filter(s => !items.some(i => i.s === s));
function addHour(S, s, date, items) { const used = {}; items.forEach(i => used[i.key] = 1); for (const k in S.fix) used[k] = 1; const f = filler(S, s, 60, date, used) || { key: 'prac:' + s }; S.fix[f.key] = { d: date, at: null, min: 60 }; }
// The calendar: plays the days forward one at a time, as if each is finished, and remembers the result.
let SIM = null; const dropSim = () => { SIM = null; };
function sim(S, today, upto) {
  if (!SIM || SIM.S !== S || SIM.today !== today) { const p = S.plans[today], c = JSON.parse(JSON.stringify(Object.assign({}, S, { plans: p ? { [today]: p } : {} }))); SIM = { S, today, Q: c, days: {}, next: today }; }
  const { Q } = SIM;
  while (SIM.next <= upto && SIM.next < '2028-04-01') { const d = SIM.next, p = d === today && Q.plans[d] ? Q.plans[d] : buildPlan(Q, d);
    SIM.days[d] = { d, items: JSON.parse(JSON.stringify(p.items)), moved: p.moved || [], cap: capFor(Q, d) };
    p.items.forEach(x => { if (!x.done) complete(Q, x, d); }); SIM.next = addD(d, 1); }
  return SIM.days;
}
const week = (S, today) => { const D = sim(S, today, addD(today, 6)); return Array.from({ length: 7 }, (_, i) => { const d = addD(today, i); return Object.assign({ tests: S.tests.filter(t => t.date === d) }, D[d]); }); };
// Up to three places for a piece of work before its deadline, best first. Practice blocks give way; revision, tests and the daily PCM hour don't.
function slots(S, today, job, by, now, rhythm) {
  const last = by && by >= today ? (diffD(today, by) > 30 ? addD(today, 30) : by) : addD(today, 7), D = sim(S, today, last), out = [];
  for (let d = today < START ? START : today; d <= last; d = addD(d, 1)) { const w = D[d]; if (!w || !w.cap) continue;
    const me = Object.assign({}, job, { at: null, done: null }), n = d === today ? now : null, items = w.items.filter(i => i.key !== job.key && !i.done), tot = () => items.reduce((a, i) => a + i.min, 0) + me.min;
    for (const pass of [i => i.flex && i.s === job.s, i => i.flex && !isPCM(i.s)]) for (let k = items.length - 1; k >= 0; k--) if (tot() > w.cap && pass(items[k])) items.splice(k, 1);
    const free = tot() <= w.cap + 15, at = items.findIndex(i => i.flex || /^c?rev/.test(i.key)); items.splice(at < 0 ? items.length : at, 0, me);
    const tl = timeline(items, d, d === today ? rhythm : 'early', n), row = tl.rows.find(r => r.i === me); if (!row || tl.end > latest(S, d)) continue;
    out.push({ d, at: row.at, end: tl.end, late: Math.max(0, tl.end - USUAL), free, load: tot() - me.min }); }
  const good = out.filter(o => !o.late).sort((a, b) => (b.free - a.free) || a.load / 60 + diffD(today, a.d) * .35 - b.load / 60 - diffD(today, b.d) * .35).slice(0, 3);
  const pick = good.length ? good : out.sort((a, b) => a.late - b.late).slice(0, 2), light = Math.min(...pick.map(o => o.load));
  return { full: !good.length, list: pick.sort((a, b) => a.d < b.d ? -1 : 1).map(o => Object.assign(o, { light: pick.length > 1 && o.load === light })) };
}
// On a new day, whatever was left undone comes along, and she is told.
function rollOver(S, today) {
  if (S.rolled === today) return; S.rolled = today; for (const d in S.flow) if (d < today) delete S.flow[d]; const prev = Object.keys(S.plans).filter(d => d < today && d >= START).sort().pop(); S.note = null;
  for (const k in S.fix) if (S.fix[k].d < today) delete S.fix[k];
  const miss = prev ? S.plans[prev].items.filter(i => !i.done && !i.flex && !(/^own/.test(i.key) && !S.tasks.some(t => 'own:' + t.id === i.key && !t.done && t.on < today))) : [];
  for (const t of S.tasks) if (!t.done && t.on < today && !miss.some(i => i.key === 'own:' + t.id)) miss.push({ key: 'own:' + t.id, s: t.s, title: t.title, min: t.min });
  if (!miss.length) return;
  miss.forEach(i => { if (/^own/.test(i.key)) { const t = S.tasks.find(t => 'own:' + t.id === i.key); if (t && t.on < today) { t.on = today; t.at = null; t.miss = 1; } } else S.fix[i.key] = { d: today, miss: 1, min: i.min }; });
  S.note = { d: today, from: prev || addD(today, -1), late: S.tasks.some(t => t.miss && t.on === today && diffD(prev || today, today) > 1), keys: miss.map(i => i.key), names: miss.map(i => (SUBS[i.s] ? SUBS[i.s].n + ': ' : '') + i.title + (/^c?rev/.test(i.key) ? ' (revision)' : '')) };
}
function missText(S, today, end) { const n = S.note; if (!n || n.d !== today) return ''; const p = S.plans[today], here = p ? p.items.filter(i => n.keys.includes(i.key)) : [], open = here.filter(i => !i.done), out = p ? (p.moved || []).filter(i => n.keys.includes(i.key)) : []; if (here.length && !open.length && !out.length) return '';
  const l = n.names, list = l.length > 3 ? l.slice(0, 2).join(', ') + ' and ' + (l.length - 2) + ' more' : l.join(l.length > 2 ? ', ' : ' and '), when = diffD(n.from, today) === 1 ? 'yesterday' : 'in the last few days', many = l.length > 1;
  return 'You didn\'t finish ' + list + ' ' + when + ', so ' + (many ? 'they\'ve' : 'it\'s') + ' moved to today. ' + (out.length ? 'Today can\'t hold all of it, so ' + out.length + (out.length > 1 ? ' go' : ' goes') + ' to tomorrow.' : end > USUAL ? 'Today is full, so you\'ll be up until about ' + clock(end) + '.' : 'There\'s room for ' + (many ? 'them' : 'it') + ', so no late night.'); }
function backlog(S, date) { const L = live(S); return { topics: S.topics.filter(t => !t.done && t.on < date), revs: S.topics.filter(t => { const r = L(t); return r && r.due < date; }).concat(Object.values(S.chapters).filter(c => c.cdone && (c.crevs || []).some(r => !r.done && r.due < date))) }; }
// Catch-up: what is behind, and different ways to clear it.
function behind(S, today) { if (today < START || (examNow(S, today) || {}).on) return []; const p = S.plans[today], done = new Set((p ? p.items : []).filter(i => i.done).map(i => i.key)); return candidates(Object.assign({}, S, { fix: {} }), today).filter(o => !done.has(o.key) && (o.kind === 'Backlog' || /^c?rev/.test(o.key) && o.due < today || /^own/.test(o.key) && o.kind === 'Moved here')); }
function catchUp(S, today, now, rhythm) {
  const B = behind(S, today), tot = B.reduce((a, i) => a + i.min, 0), keys = new Set(B.map(i => i.key)), out = []; if (!B.length) return { tot, n: 0, ways: [] };
  const D = sim(S, today, addD(today, 21)), load = d => (D[d] ? D[d].items : []).filter(i => !i.done && !keys.has(i.key)).reduce((a, i) => a + i.min, 0);
  const lay = (room, days) => { const left = B.slice(), days2 = []; for (let k = 0; k < days && left.length; k++) { const d = addD(today, k); let r = room(d); const got = []; for (let j = 0; j < left.length;) if (left[j].min <= r) { r -= left[j].min; got.push(left[j]); left.splice(j, 1); } else j++; if (got.length) days2.push({ d, items: got, min: got.reduce((a, i) => a + i.min, 0) }); } return left.length ? null : days2; };
  const hard = d => roomLeft(S, d, d === today ? now : null, d === today ? rhythm : 'early') - load(d);
  const big = Math.max(...B.map(i => i.min)), ex = Math.max(45, big), a = lay(d => capFor(S, d) ? Math.min(ex, hard(d)) : 0, 14); if (a) out.push({ id: 'extra', days: a, extra: 1, t: a.length === 1 ? 'Clear it all today' : 'A little extra for ' + a.length + ' days', s: 'Up to ' + ex + ' min more on each of those days.' });
  for (let k = 1; k <= 8; k++) { const d = addD(today, k); if (dayType(d) !== 'sun' || !capFor(S, d)) continue; if (hard(d) >= tot) out.push({ id: 'free', days: [{ d, items: B, min: tot }], extra: 1, t: 'Clear it all on ' + parseD(d).toLocaleDateString('en-IN', { weekday: 'long' }), s: 'One longer day, and your weeknights stay the same.' }); break; }
  const c = lay(d => Math.min(60, Math.max(0, capFor(S, d) - load(d)), hard(d)), 21); if (c && !(a && c.length === 1 && a.length === 1)) out.push({ id: 'slow', days: c, t: c.length === 1 ? 'It fits today as it is' : 'No extra time, done by ' + parseD(c[c.length - 1].d).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }), s: 'Uses only the free space you already have.' });
  if (c && a && c.length <= a.length) out.splice(out.findIndex(w => w.id === 'extra'), 1);
  return { tot, n: B.length, ways: out, load };
}
function useWay(S, w, load) { for (const day of w.days) { if (w.extra) { const need = load(day.d) + day.min, c = capFor(S, day.d); if (need > c) { if (S.plans[day.d] && S.plans[day.d].cap != null) S.plans[day.d].cap = need; else S.caps[day.d] = need; } } for (const i of day.items) if (/^own/.test(i.key)) { const t = S.tasks.find(t => 'own:' + t.id === i.key); if (t) { t.on = day.d; t.at = null; t.miss = 0; } } else S.fix[i.key] = { d: day.d, at: null, min: i.min, cu: 1 }; } }
// Weak chapters: how much of the 200 each one has been costing, with recent tests counting more.
function weak(S) { const out = {}; const T = S.tests.filter(t => t.got != null && t.max > 0 && t.lost).sort((a, b) => a.date < b.date ? 1 : -1); for (const t of T) for (const id of new Set([...t.chs, ...Object.keys(t.lost)])) { const o = out[id] = out[id] || { id, w: 0, v: 0, k: 0, part: null, last: null }; const q = Math.pow(.7, o.k++), l = +t.lost[id] || 0; o.w += q; o.v += q * l / t.max; if (l && !o.last) { o.last = t; o.part = (t.lostPart || {})[id] || null; } } return Object.values(out).filter(o => o.v > 0 && S.chapters[o.id]).map(o => { const s = S.chapters[o.id].s; return Object.assign(o, { s, pct: 100 * o.v / o.w, cost: isPCM(s) ? 100 * o.v / o.w * (s === 'M' ? 1 : .5) : 0 }); }).sort((a, b) => b.cost - a.cost || b.pct - a.pct); }
function alerts(S, date) {
  const out = [];
  for (const t of S.tests.slice().sort((a, b) => a.date < b.date ? -1 : 1)) { if (t.got != null) continue; const L = testLoad(S, t, date);
    if (L.days < 0) out.push({ go: 'tests', hot: 0, text: t.name + ' is over. Add your marks when you get them.' });
    else if (L.days === 0) out.push({ go: 'tests', hot: 1, text: t.name + ' is today. You\'ve done the work. Breathe, and read every question twice.' });
    else if (L.days <= 14) out.push({ go: 'tests', hot: L.days <= 7 && L.left > 0, text: SUBS[t.s].n + ' test ' + inDays(L.days) + '. ' + (L.left ? 'You\'ve finished ' + L.done + ' of ' + L.all + (L.all > 1 ? ' chapters' : ' chapter') + '. ' + L.per + ' min a day gets you there.' : 'Every chapter is ready.') }); }
  const b = backlog(S, date); if (b.topics.length) out.push({ go: 'today', hot: b.topics.length > 3, text: b.topics.length + (b.topics.length > 1 ? ' topics are' : ' topic is') + ' waiting from earlier. I\'ll fit ' + (b.topics.length > 1 ? 'them' : 'it') + ' in, a little each day.' });
  return out;
}
function hash(s) { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; }
function festOn(d) { for (const k in FESTS) if (FESTS[k].days.some(x => x === d || x === d.slice(5))) return k; return null; }
function weatherFor(S, d) {
  const f = festOn(d); if (f && FESTS[f].snow) return 'snow'; if (f) return 'clear';
  if (hash('snow' + d) < .07) return 'snow';
  const b = backlog(S, d), n = b.topics.length + b.revs.length * .5 + S.tests.filter(t => { const L = testLoad(S, t, d); return t.got == null && L.days > 0 && L.days <= 5 && L.per > 90; }).length * 2;
  return n < 1 ? 'clear' : n < 3 ? 'cloudy' : n < 6 ? 'rain' : 'storm';
}
function lineFor(d) { const n = LINES.length, i = diffD(START, d) + n * 40, cyc = Math.floor(i / n), a = [...Array(n).keys()];
  for (let k = n - 1; k > 0; k--) { const j = Math.floor(hash(cyc + ':' + k) * (k + 1)); [a[k], a[j]] = [a[j], a[k]]; } return LINES[a[i % n]]; }
// Estimate from her own marks: recent tests count more, bigger tests count a little more.
function predict(S, s) { const T = S.tests.filter(t => t.s === s && t.got != null && t.max > 0).sort((a, b) => a.date < b.date ? 1 : -1); if (!T.length) return null;
  let w = 0, v = 0; T.forEach((t, i) => { const k = Math.pow(.72, i) * Math.sqrt(Math.min(t.max, 100)); w += k; v += k * t.got / t.max; }); return { pct: 100 * v / w, n: T.length, last: 100 * T[0].got / T[0].max }; }
function cutoff(S) { const M = predict(S, 'M'), P = predict(S, 'P'), C = predict(S, 'C'); return { M, P, C, val: M && P && C ? M.pct + P.pct / 2 + C.pct / 2 : null }; }
function pace(S, d) { const all = PCM.flatMap(s => chIds(S, s)), done = all.filter(id => chDone(S.chapters[id])).length, start = START, span = Math.max(1, diffD(start, S.set.finish)), gone = Math.max(0, Math.min(1, diffD(start, d) / span)); return { all: all.length, done, should: Math.floor(all.length * gone), left: all.length - done, days: Math.max(0, diffD(d, S.set.finish)) }; }
function winFact(S, d) { const p = pace(S, d), a = p.done - p.should, b = backlog(S, d), rv = S.topics.reduce((n, t) => n + t.revs.filter(r => r.done).length, 0), it = (S.plans[d] ? S.plans[d].items : []), m = it.reduce((x, i) => x + (i.done ? i.min : 0), 0);
  if (a >= 1) return 'You\'re ' + a + (a > 1 ? ' chapters' : ' chapter') + ' ahead of schedule.';
  if (S.topics.length && !b.topics.length && !b.revs.length && !S.topics.some(t => !t.done)) return 'Everything taught so far is finished. Backlog: zero.';
  if (rv >= 5) return rv + ' revisions done so far. That\'s how things stay learnt.'; return hm(m) + ' of real work tonight, and nothing left on the list.'; }
if (typeof module !== 'undefined') module.exports = { testNear, awayFor, trendOn,  useDays, filler, isPCM, dayType, REV, uid, parseD, breaksFor, spot, finishPart, finishChapter, taskUnit, live, papersOf, examNow, examFit, prepNeed, behind, catchUp, useWay, weak, revDates, chLeft, chPct, candidates,  missingPCM, addHour, slots, sim, rollOver, missText, dropSim, upgrade, clock, freshState, buildPlan, complete, week, addD, diffD, alerts, weatherFor, lineFor, predict, cutoff, timeline, roomLeft, festOn, pace, winFact, capFor, bumpMistake, hm, clock, testLoad, chDone };
