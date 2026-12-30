// Reads what she says about her day and shapes the plan around it. Plain rules only: no AI, no internet, no cost.
// Nothing here changes her saved plan. Every function works on a copy, and the copy is used only once she approves it.
if (typeof require !== 'undefined' && typeof buildPlan === 'undefined') Object.assign(globalThis, require('./plan.js'));
const SUBWORDS = { M: /\bmath(s|ematics)?\b/i, P: /\bphysics\b|\bphy\b/i, C: /\bchem(istry)?\b/i, CS: /\bcomputer( science)?\b|\bcs\b/i, E: /\benglish\b/i, F: /\bfrench\b/i };
const subIn = t => Object.keys(SUBWORDS).filter(s => SUBWORDS[s].test(t));
const NUMW = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, half: .5, a: 1, an: 1 };
// "4:30", "5 PM", "7", "noon" to minutes. Without am or pm, 1 to 11 means the afternoon or evening unless it says morning.
function clockIn(h, m, ap, text = '') { h = +h; m = +(m || 0); if (h > 24 || m > 59) return null; ap = (ap || '').toLowerCase().replace(/\./g, ''); if (ap === 'pm' && h < 12) h += 12; else if (ap === 'am' && h === 12) h = 24; else if (!ap && h >= 1 && h <= 11 && !(h >= 7 && /morning/i.test(text))) h += 12; else if (!ap && h === 12 && /night|midnight/i.test(text)) h = 24; return h * 60 + m; }
const T = '(\\d{1,2})(?:[:.](\\d{2}))?\\s*(a\\.?m\\.?|p\\.?m\\.?)?(?!\\s*(?:%|marks|sums|questions|problems|hours?|hrs?|h\\b|min))(?![\\d.:])';
function minutesIn(t) { let m = 0, x; if (x = t.match(/(\d+(?:\.\d+)?|one|two|three|four|five|six|seven|eight|half an?|an?)\s*(?:and a half\s*)?(?:hours?|hrs?|h)\b/i)) { const w = x[1].toLowerCase(); m += (w.startsWith('half') ? .5 : NUMW[w] || parseFloat(w)) * 60; if (/hour and a half|hours and a half|and a half hours/i.test(t)) m += 30; } if (x = t.match(/(\d+)\s*(?:more\s*)?(?:min(?:ute)?s?)\b/i)) m += +x[1]; return Math.round(m) || null; }
const DAYN = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
function dateIn(t, today) { if (/day after tomorrow/i.test(t)) return addD(today, 2); if (/\b(tomorrow|tmrw|tmr)\b/i.test(t)) return addD(today, 1); if (/\btoday\b|\btonight\b/i.test(t)) return today; const m = t.match(new RegExp('\\b(' + DAYN.join('|') + ')\\b', 'i')); if (m) { const n = (DAYN.indexOf(m[1].toLowerCase()) - parseD(today).getDay() + 7) % 7 || 7; return addD(today, n); } return null; }
const DANGER = /\b(kill myself|suicid\w*|end my life|want to die|wanna die|don'?t want to (live|be alive|exist)|hurt(ing)? myself|self.?harm|cut(ting)? myself|better off dead|no reason to live)\b/i;

function understand(text, S, today, now) {
  const t = ' ' + String(text || '').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim() + ' ', f = { text: t.trim(), away: [], tests: [], more: [], less: [], tasks: [], ask: null, got: 0 }; let x;
  if (DANGER.test(t)) return Object.assign(f, { danger: 1, got: 1 });
  const hit = (k, v) => { f[k] = v; f.got++; };
  if (/\b(fever|vomit\w*|hospital|migraine|very sick|really sick|so sick|i'?m sick|am sick|i'?m ill|unwell|passed away|funeral)\b/i.test(t)) hit('off', 1);
  else if (/\b(day off|no study(ing)? today|can'?t study (at all )?today)\b/i.test(t)) hit('off', 1);
  if (/\b(don'?t (feel like|want to|wanna) (study|studying|do|start|work)|not in the mood|skip (everything|today|studying)|i'?ll (just )?do it (later|tomorrow)|too lazy|so lazy|feeling lazy|can i skip)\b/i.test(t)) hit('slack', 1);
  const neg = /\bnot (that |so |very |really )?(tired|sleepy|exhausted|sick)\b/i.test(t);
  if (!neg && /\b(exhaust\w*|tired|drained|sleepy|low energy|worn out|burnt? out|no energy|headache|cramps|period|slept (badly|late|late)|didn'?t sleep|a bit low|feeling low|stressed|overwhelmed|fried)\b/i.test(t)) hit('energy', /\b(exhaust\w*|drained|burnt? out|no energy|worn out|fried|overwhelmed)\b/i.test(t) ? -2 : -1);
  else if (neg) hit('energy', 0);
  else if (/\b(productive|energetic|full of energy|fresh|motivated|pumped|as much as possible|great today|feeling (great|good|amazing)|ready to go|lock(ed)? in|grind)\b/i.test(t)) hit('energy', 1);
  if (/\b(holiday|no school|no class(es)?|school('s| is)? (off|closed)|leave today|stay(ing)? home|off day|not going to school|bunk\w*)\b/i.test(t)) hit('day', 'sun');
  else if (/\b(school (today|till|until)|have school|go(ing)? to school|got school|there'?s school|there is school)\b/i.test(t)) hit('day', 'school');
  const used = []; const mark = m => used.push(m[0]);
  if (x = t.match(new RegExp('\\b(?:home|back|return(?:ing)?|reach(?:ing)?(?: home)?)\\b(?: home)?[^.,;]{0,14}?\\b(?:by|at|around|about|only at|only by)?\\s*' + T, 'i'))) { const m = clockIn(x[1], x[2], x[3], t); if (m) { f.home = m; mark(x); } }
  let rest = t; used.forEach(u => rest = rest.replace(u, ' ; '));
  const OUT = 'going out|go out|heading out|stepping out|leav(?:e|ing)|out(?=\\s+(?:at|from|by|with|for))|wedding|function|party|dinner out|temple|travel\\w*|tuition|class(?=\\s+(?:at|from))|basketball|practice match|match(?=\\s+(?:at|from))|visit\\w*|relatives|guests?|doctor|dentist|appointment|shopping|family (?:time|dinner)|birthday|plans?(?=\\s+(?:at|from))|hang(?:ing)? out|meet(?:ing)?(?! deadline)';
  const label = w => /tuition/i.test(w) ? 'Tuition' : /wedding/i.test(w) ? 'Wedding' : /basketball|match/i.test(w) ? 'Match' : /doctor|dentist|appointment/i.test(w) ? 'Appointment' : /temple/i.test(w) ? 'Temple' : /birthday|party/i.test(w) ? 'Party' : /guest|relatives|visit/i.test(w) ? 'Family' : /meet/i.test(w) ? 'Meeting' : 'Out';
  if (x = rest.match(new RegExp('\\b(' + OUT + ')\\b', 'i'))) { const a = rest.slice(Math.max(0, x.index - 30)), near = a.split(/\.(?!\d)|;/).find(q => q.includes(x[1])) || a; let g, at = null, end = null;
    if (g = near.match(new RegExp('\\b(?:from|between)?\\s*' + T + '\\s*(?:to|till|until|-|and)\\s*' + T, 'i'))) { end = clockIn(g[4], g[5], g[6], t); at = clockIn(g[1], g[2], g[3] || g[6], t); if (at > end) at = clockIn(g[1], g[2], 'am', t); }
    else if (g = near.match(new RegExp('\\b(?:at|from|by|around|after)\\s*' + T, 'i'))) at = clockIn(g[1], g[2], g[3], t);
    else if (/\b(now|right now)\b/i.test(near)) at = now; else if (/evening/i.test(near)) at = 1080; else if (/afternoon/i.test(near)) at = 840; else if (/morning/i.test(near)) at = 540;
    const len = minutesIn(near); if (f.home && at != null && end == null && f.home > at) { end = f.home; f.home = null; } if (at != null && end == null && len) end = at + len;
    if (at != null && end != null && end > at) { f.away.push([at, end - at, label(x[1])]); f.got++; } else if (at != null) { f.away.push([at, null, label(x[1])]); f.ask = 'back'; f.got++; } else if (!f.home) { f.ask = 'out'; f.outLabel = label(x[1]); f.got++; } }
  if (f.home && f.away.some(a => a[1] != null && Math.abs(a[0] + a[1] - f.home) <= 30)) f.home = null;
  if (f.home) { f.got++; if (!f.day && dayNo(today) !== 'sun' && now < 960) f.day = null; }
  if (/\b(watch(ing)?|see)\b[^.]{0,24}\b(movie|film|show|series|episode)\b|\bmovie\b/i.test(t)) { f.movie = /\b(episode|show|series)\b/i.test(t) && !/movie|film/i.test(t) ? 60 : 150; const len = minutesIn(t.split(/movie|film|show|series|episode/i).slice(1).join(' ').slice(0, 26)); if (len >= 30 && len <= 240) f.movie = len; f.got++; }
  // Tests and exams
  for (const q of t.split(/\.(?!\d)|;|\band (?=i\b)/i)) if (/\b(test|exam|paper|quiz)\b/i.test(q) && !/question papers?|past papers?|test yourself/i.test(q)) { const ss = subIn(q), d = dateIn(q, today) || dateIn(t, today); if (ss.length && d) for (const s of ss) { const nos = [...q.matchAll(/\b(?:chapters?|units?|ch|lessons?)\s*((?:\d{1,2}(?:\s*(?:,|and|&|to|-)\s*)?)+)/gi)].flatMap(m => { const n = m[1].match(/\d+/g).map(Number); return /to|-/.test(m[1]) && n.length === 2 ? Array.from({ length: n[1] - n[0] + 1 }, (_, i) => n[0] + i) : n; }); f.tests.push({ s, date: d, chs: nos.map(n => s + n).filter(id => S.chapters[id]) }); f.got++; } }
  // What to lean towards, and what to leave out
  for (const s in SUBWORDS) { const w = SUBWORDS[s].source; if (new RegExp('\\b(skip|no|without|drop|not)\\s+(?:any\\s+|do(?:ing)?\\s+)?(?:' + w + ')', 'i').test(t)) { f.less.push(s); f.got++; } else if (new RegExp('\\b(more|focus on|mostly|only|mainly|prioriti[sz]e|start with|extra)\\s+(?:on\\s+)?(?:' + w + ')', 'i').test(t)) { f.more.push(s); if (new RegExp('\\bonly\\s+(?:' + w + ')', 'i').test(t)) f.only = s; f.got++; } }
  if (/\b(finished|done with|completed|over with)\b/i.test(t) && !/\b(when|once|after|until|till|if|want to|need to|have to) (i('ve|'m)?|i have)?\s*(am )?(finished|done|completed)\b/i.test(t)) { f.done = subIn(t)[0] || 'now'; f.doneCh = /\bchapter\b/i.test(t); f.got++; }
  if (/\b(another|more time|extra time|extend|longer|\d+ more min\w*|more min\w*)\b/i.test(t) && !f.done) { f.extend = Math.min(120, minutesIn(t) || 30); f.extS = subIn(t)[0] || null; f.got++; }
  if (/\b(only|just)\b[^.]{0,18}\b(have|got|free|study|do)\b|\b(have|got) only\b|\bfree for\b/i.test(t) && minutesIn(t) && !f.extend) { f.cap = minutesIn(t); f.got++; }
  if (x = t.match(new RegExp('\\b(?:sleep|bed|stop)\\s*(?:early\\s*)?(?:by|at|before)\\s*' + T, 'i'))) { const m = clockIn(x[1], x[2], x[3], t + ' night'); if (m) { f.end = m < 720 ? m + 1440 : m; f.got++; } }
  if (/\b(break|rest|nap|lie down)\b/i.test(t) && !f.movie && !f.off) { f.rest = Math.min(120, minutesIn(t) || (/nap/i.test(t) ? 40 : 30)); f.got++; }
  // Work she names: "I need to finish exercise 1.3 for an hour"
  for (const q of t.split(/\.(?!\d)|;| and then | then | and (?=i\b)/i)) { const m = q.match(/\b(?:need to|have to|want to|must|should|gotta|going to|got to)\s+(finish|complete|do|study|solve|revise|write|read|learn|practi[sc]e)\s+(.{3,70})/i); if (!m || f.tests.length && /test|exam/i.test(q)) continue; const what = m[2].replace(/\b(for|in|within)\s+(about\s+)?(\d|an?|one|two|three|half).*$/i, '').replace(/\b(today|tonight|now|please)\b/gi, '').replace(/[ ,!]+$/, '').trim(), s = subIn(q)[0] || (/(exercise|sums)\b/i.test(what) ? 'M' : null); if (!s || !/\d|exercise|sums|record|homework|assignment|notes|numericals|chapter|equations|derivation|essay|program/i.test(what)) continue; const v = m[1].toLowerCase(); f.tasks.push({ s, title: v[0].toUpperCase() + v.slice(1) + ' ' + what, min: minutesIn(q) || 60 }); f.got++; }
  if (!f.got && /\b(plans?( have| has|'ve)? changed|something came up|change of plans?|emergency)\b/i.test(t)) { f.ask = 'changed'; f.got++; }
  if (!f.got && /\b(normal|usual|regular|okay|ok|fine|good|nothing special|same|alright)\b/i.test(t)) { f.plain = 1; f.got++; }
  if (f.tests.length && !f.ask) { const n = f.tests.find(q => q.date > today && q.date <= addD(today, 7) && !q.chs.length && !S.tests.some(o => o.s === q.s && o.date === q.date && o.chs.length)); if (n) f.ask = 'chs'; }
  return f; }
const dayNo = d => dayType(d);

const wide = (S, today) => S.tests.some(q => q.got == null && q.date === addD(today, 1));
const bedtime = (S, today, f) => f && f.end ? f.end : wide(S, today) ? 1440 : 1380;
const activeItem = (p, now) => p.items.find(i => !i.done && i.at != null && now >= i.at && now < i.at + i.min) || p.items.filter(i => !i.done && i.at != null && i.at <= now).sort((a, b) => b.at - a.at)[0] || p.items.find(i => !i.done);
const minsOf = I => I.reduce((a, i) => a + (i.done ? 0 : i.min), 0);
// Meals and proper breaks for the shape of day it is. A tired day starts later and rests longer.
function restsFor(type, e, from, home) {
  if (type === 'sun') return (e < 0 ? [[690, 30, 'Rest'], [780, 90, 'Lunch and a proper rest'], [960, 60, 'Go out, or do nothing at all'], [1110, 30, 'Snack and music'], [1200, 50, 'Dinner']] : [[660, 20, 'Music break'], [780, 60, 'Cook something, then lunch'], [960, 45, 'Go out, or do nothing at all'], [1110, 20, 'Snack and music'], [1200, 45, 'Dinner'], [1335, 15, 'Short break']]);
  const st = home != null ? home : type === 'sat' ? 930 : 1020; return [...(st < 960 ? [[1080, 20, 'Snack and music']] : []), [Math.max(1170, Math.min(1230, st + 120)), 45, 'Dinner'], [1335, 15, 'Short break']]; }
// Suggested study, only to fill the time she has. Maths leads and weak subjects get a larger share. She approves or removes each one.
function suggestFill(Q, today, items, room, f) {
  const W = weak(Q), cost = s => Math.min(1, W.filter(o => o.s === s).reduce((a, o) => a + o.cost, 0) / 20), share = { M: 1.35, P: 1, C: 1 }; for (const s of PCM) { share[s] += cost(s) * .5; if ((f.more || []).includes(s)) share[s] += 1; if ((f.less || []).includes(s) || f.only && f.only !== s) share[s] = 0; if (Q.tests.some(t => t.got == null && t.s === s && t.date === addD(today, 1))) share[s] += 1.6; }
  const tot = share.M + share.P + share.C || 1, all = minsOf(items) + room, have = s => items.filter(i => i.s === s && !i.done).reduce((a, i) => a + i.min, 0), out = [], used = {}; items.forEach(i => used[i.key] = 1);
  for (let g = 0; g < 8 && room >= 30; g++) { const s = PCM.filter(s => share[s] && !(used['x' + s])).sort((a, b) => (all * share[b] / tot - have(b) - out.filter(i => i.s === b).reduce((n, i) => n + i.min, 0)) - (all * share[a] / tot - have(a) - out.filter(i => i.s === a).reduce((n, i) => n + i.min, 0)))[0]; if (!s) break;
    const o = filler(Q, s, Math.min(room, f.energy < 0 ? 45 : s === 'M' ? 90 : 60), today, used); if (!o) { used['x' + s] = 1; continue; } if (o.min < 20) { used['x' + s] = 1; continue; }
    if (/^prac/.test(o.key)) { const w = W.find(q => q.s === s); if (w) o.title = 'Practise ' + (w.part || 'weak spots') + ' from ' + Q.chapters[w.id].n; }
    used[o.key] = 1; room -= o.min; out.push(Object.assign(o, { kind: 'Suggested', why: 'Suggested because you have the time. Take it out if it isn\'t right.', flex: 1, sug: 1 })); }
  return out; }

// Builds a new version of today from what she said. Returns { Q, p, f, say, end, cut } and leaves S untouched.

function reshape(S, today, now, f, first) {
  const Q = JSON.parse(JSON.stringify(S)); Q.flow = Q.flow || {}; useDays(Q); dropSim();
  try {
    const p = Q.plans[today] || (Q.plans[today] = { skip: {}, goal: '', rhythm: 'early', items: [], moved: [] }), old = Q.flow[today] || null, cut = [], notes = [], e = f.energy || 0; p.items = p.items || []; p.skip = first ? {} : p.skip || {};
    if (f.day) { if (f.day === 'sun' && dayType(today) !== 'sun') Q.days[today] = 'sun'; if (f.day === 'school' && dayType(today) === 'sun') Q.days[today] = parseD(today).getDay() === 6 ? 'sat' : 'school'; }
    const type = dayType(today), live0 = p.items.filter(i => !i.done), fl = { away: (old && !first ? old.away : []).slice(), start: old && !first ? old.start : null };
    // The day's edges
    if (f.home != null) { if (f.home > now || type !== 'sun') fl.start = f.home + (e < 0 ? 45 : 30); if (type === 'sun' && f.home > now && !f.away.length) fl.away.push([Math.max(now, 480), f.home - Math.max(now, 480), 'Out']); }
    else if (first && type === 'sun' && e < 0) fl.start = 600;
    for (const a of f.away) if (a[1] != null) { fl.away = fl.away.filter(b => b[0] >= a[0] + a[1] || b[0] + b[1] <= a[0]); fl.away.push(a); }
    if (f.rest || e === -2 && !first) fl.away.push([Math.ceil(now / 5) * 5, f.rest || 30, 'Rest']);
    let br = first || !old || f.day || f.home != null ? restsFor(type, e, now, f.home) : old.base; const busy = (at, len) => fl.away.concat(trendOn(today)).some(a => at < a[0] + a[1] && at + len > a[0]);
    if (Q.tr && Q.tr.slot && Q.tr.slot.d === today && !Q.tr.slot.end && f.away.some(a => a[1] != null && a[0] < Q.tr.slot.at + Q.tr.slot.min && a[0] + a[1] > Q.tr.slot.at)) { Q.tr.slot = null; useDays(Q); notes.push('That clashes with your trends hour, so pick a new time for it.'); }
    const base = br; fl.base = base; fl.breaks = base.filter(b => !busy(b[0], b[1])); Q.flow[today] = fl;
    // What changed in the work itself
    let doneIt = null, longer = null;
    if (f.done) { doneIt = f.done === 'now' ? activeItem(p, now) : p.items.find(i => !i.done && i.s === f.done); if (doneIt) { doneIt.was = doneIt.at != null ? doneIt.at : now; complete(Q, doneIt, today); } }
    if (f.extend) { longer = f.extS ? p.items.find(i => !i.done && i.s === f.extS) : activeItem(p, now); if (longer) { const begun = longer.at != null && longer.at <= now; longer.min = Math.min(240, longer.min + f.extend); longer.run = 1; longer.rem = begun ? Math.max(10, longer.at + longer.min - Math.ceil(now / 5) * 5) : longer.min; if (/^own/.test(longer.key)) { const t = Q.tasks.find(t => 'own:' + t.id === longer.key); if (t) t.min = longer.min; } } }
    const newT = f.tests.filter(q => q.date >= today).map(q => { let o = Q.tests.find(t => t.s === q.s && t.date === q.date && t.got == null); if (!o) { o = { id: uid(), s: q.s, name: SUBS[q.s].n + ' test', date: q.date, chs: [], got: null, max: null }; Q.tests.push(o); } if (q.chs.length) o.chs = [...new Set(o.chs.concat(q.chs))]; return o; });
    for (const q of f.tasks) Q.tasks.push(Object.assign({ id: uid(), s: q.s, title: q.title, min: Math.min(180, q.min), by: null, on: today, at: null, done: null, rv: REV.slice() }, spot(Q, q.s, q.title)));
    // How much today should hold
    const done = p.items.filter(i => i.done), doneMin = done.reduce((a, i) => a + i.min, 0), normal = Q.set[type], tomorrowTest = Q.tests.some(t => t.got == null && t.date === addD(today, 1));
    let aim; if (f.off) aim = 0; else if (f.cap) aim = f.cap; else if (f.slack) aim = 45; else if (first || f.day || f.home != null) aim = type === 'sun' ? (e < 0 ? Math.min(180, normal) : e > 0 ? Math.min(480, normal) : Math.min(360, normal)) : e < 0 ? Math.min(90, normal) : e > 0 ? normal : Math.min(180, normal); else aim = e < 0 ? Math.min(180, Math.max(60, Math.round(minsOf(live0) * (e === -2 ? .35 : .55)))) : e > 0 ? minsOf(live0) + 60 : null;
    if (aim && tomorrowTest && aim < 90) aim = 90;
    // Candidates: what is on today's plan, plus anything newly due. Fresh work keeps its place; things she took off stay off.
    const cur = first || f.off || f.slack ? null : p.items.find(i => !i.done && i.at != null && i.at <= now && now < i.at + i.min); if (cur && cur !== doneIt) { const left = Math.max(5, cur.at + cur.min - Math.ceil(now / 5) * 5); if (f.rest || e === -2) cur.min = left; else { cur.run = 1; cur.rem = left; } }
    if (longer && longer.run && longer.at != null && now >= longer.at + longer.min) { longer.min = longer.rem = f.extend; longer.at = null; }
    const mine = p.items.filter(i => !i.done && i !== doneIt).map(i => Object.assign({}, i, { at0: i.run ? i.at : null, at: i.fz ? null : i.at })), have = new Set(p.items.map(i => i.key));
    const pool = mine.concat(candidates(Q, today).filter(o => !have.has(o.key) && !(p.skip[o.key]) && (first || o.pr >= 110 || newT.length && /^(final|prep)/.test(o.key)))).filter(i => !(first && i.sug));
    const urgent = o => /^final/.test(o.key) || /^own/.test(o.key) && (o.by && o.by <= addD(today, 1) || f.tasks.some(q => q.title === o.title)) || o.at != null && !o.fz && /^own/.test(o.key) || newT.some(t => t.date <= addD(today, 1) && o.s === t.s && /^(prep|final|mock)/.test(o.key)) || o.run;
    const base1 = o => (/^own/.test(o.key) ? 118 : o.sug ? 40 : /^final/.test(o.key) ? 150 : /^prep/.test(o.key) ? 100 : o.pr || 80), score = o => base1(o) + (o.s === 'M' ? 14 : isPCM(o.s) ? 6 : 0) + (urgent(o) ? 100 : 0) + ((f.more || []).includes(o.s) ? 40 : 0) - ((f.less || []).includes(o.s) ? 200 : 0) - (f.only && f.only !== o.s ? 120 : 0) + (e < 0 && /^c?rev/.test(o.key) && o.min <= 30 ? 10 : 0);
    pool.sort((a, b) => score(b) - score(a));
    const endBy = f.movie ? 1410 : bedtime(Q, today, f), n = now, order = I => { const r = o => o.run ? -1 : newT.concat(Q.tests.filter(t => t.date === addD(today, 1) && t.got == null)).some(t => t.s === o.s) && /^(prep|mock)/.test(o.key) ? 0 : newT.concat(Q.tests.filter(t => t.date === addD(today, 1) && t.got == null)).some(t => t.s === o.s) && !/^final/.test(o.key) ? 1 : e < 0 && /^c?rev/.test(o.key) && o.min <= 20 ? 1 : o.s === 'M' && !/^c?rev|^mis/.test(o.key) ? 2 : /^own|^learn/.test(o.key) ? 3 : /^final/.test(o.key) ? 9 : /^c?rev|^mis/.test(o.key) ? 6 : 4; const k = I.map((i, x) => [i, r(i), x]); k.sort((a, b) => a[1] - b[1] || a[2] - b[2]); return k.map(q => q[0]); };
    const lay = (I, away) => { fl.away = away; fl.breaks = base.filter(b => !busy(b[0], b[1])); const run = I.find(i => i.run); const L = I.map(i => i === run ? Object.assign({}, i, { min: i.rem }) : i), tl = timeline(L, today, p.rhythm, n); tl.rows.forEach(q => { if (q.i && run && q.i.key === run.key) q.i = run; }); return tl; };
    const away0 = fl.away.slice(); let limit = aim == null ? 1e4 : aim, pick, tl, film = null;
    for (let g = 0; g < 60; g++) { pick = []; let tot = 0; for (const o of pool) if (!((f.less || []).includes(o.s) && !urgent(o)) && !(f.off) && (tot + (o.run ? o.rem : o.min) <= limit || urgent(o) && g < 45 || !pick.length && !g && f.cap && o.min <= limit * 1.3)) { pick.push(o); tot += o.run ? o.rem : o.min; }
      if (aim && tot < aim - 20 && (first || e > 0 || f.day || f.home != null) && !f.slack && g < 40) { const room = Math.min(limit, aim) - tot; if (room >= 30) pick.push(...suggestFill(Q, today, pick, room, f)); }
      if ((f.slack || f.off === undefined && aim && !pick.length) && !pick.some(i => i.s === 'M') && !(f.less || []).includes('M')) { const o = suggestFill(Q, today, pick, 45, { only: 'M', energy: -1 })[0]; if (o) pick.push(o); }
      if (f.slack) { const top = pick.filter(i => urgent(i) && !/^own/.test(i.key)); pick = top.length ? top : [pick.find(i => i.s === 'M') || pool.find(i => i.s === 'M') || pool[0]].filter(Boolean); }
      pick = order(pick); tl = lay(pick, away0); film = null;
      if (f.movie) { const dn = base.find(b => /inner/.test(b[2])), from = Math.max(type === 'sun' && now < 1080 ? 1215 : 0, dn && now < dn[0] + 10 ? dn[0] + dn[1] : 0), len = f.movie, last = 1410 - len; let at = Math.ceil(Math.max(tl.end || 0, from, now) / 15) * 15; const fits = () => at <= last && !away0.concat(trendOn(today)).some(a => at < a[0] + a[1] && at + len > a[0]); if (fits()) { film = [at, len, len < 90 ? 'Something to watch' : 'Movie, no interruptions']; tl = lay(pick, away0.concat([film])); break; } if (limit > minsOf(pick)) limit = minsOf(pick); }
      else if (!pick.length || tl.end <= endBy) break;
      if (!pick.length) break; limit = Math.min(limit, minsOf(pick)) - 15; if (limit <= 0) { if (f.movie && !film) break; } }
    if (f.noFilm) notes.push(f.noFilm);
    if (f.movie && !film) f.noFilm = (f.movie > 60 && now < 1350 ? 'A whole movie doesn\'t fit before 11:30 pm tonight. An episode after your work does. Say "watch an episode".' : 'It\'s too late for that tonight. Pick a night this weekend and it goes in first.'); if (f.movie && !film) return reshape(S, today, now, Object.assign({}, f, { movie: null }), first);
    const inn = new Set(pick.map(i => i.key));
    for (const o of pool) if (!inn.has(o.key)) { if (!o.sug) cut.push(o); if (/^own/.test(o.key)) { const t = Q.tasks.find(t => 'own:' + t.id === o.key); if (t) { t.on = addD(today, 1); t.at = null; t.miss = 0; } } else { p.skip[o.key] = 1; delete Q.fix[o.key]; } }
    if (doneIt && !p.items.includes(doneIt)) done.push(doneIt);
    // Fix the times, so this is a real timetable and not a moving list.
    tl.rows.forEach(q => { if (!q.i) return; const own = q.i.at != null && !q.i.fz; if (!own) q.i.fz = 1; if (!q.i.run) q.i.at = q.at; else { q.i.at = q.i.at0 != null && now < q.i.at0 + q.i.min ? q.i.at0 : Math.ceil(now / 5) * 5 - (q.i.min - q.i.rem); q.i.fz = 1; } });
    pick.forEach(i => { i.pin = 1; i.id = i.id || uid(); delete i.run; delete i.rem; delete i.at0; });
    p.items = p.items.filter(i => i.done).concat(pick.slice().sort((a, b) => a.at - b.at)); p.moved = cut.map(o => ({ key: o.key, s: o.s, title: o.title, kind: o.kind, min: o.min, why: 'Comes back tomorrow.' }));
    fl.breaks = usefulBreaks(tl, f.off); p.cap = Math.max(0, minsOf(p.items)) + doneMin; p.nosug = 1; p.ok = null;
    return { Q, p, f, first, cut, notes, film, end: tl.end, rows: rowsOf(Q, today, now), tot: minsOf(p.items), say: speak({ f, first, type, p, cut, notes, film, end: tl.end, doneIt, longer, newT, e, now, Q, today }) };
  } finally { useDays(S); dropSim(); } }
// Small breaks only make sense while there is still work after them. Meals and going out stay.
const usefulBreaks = (tl, off) => tl.rows.filter(q => q.rest && !q.away && (/inner|lunch/i.test(q.rest) || !off && /Go out/.test(q.rest) || !off && q.at < tl.end)).map(q => [q.at, q.min, q.rest]);
const rowsOf = (Q, today, now) => timeline(Q.plans[today].items, today, Q.plans[today].rhythm, now).rows;
// After she removes something, changes its length or shifts the order, times are worked out again.
function reflow(Q, S, today, now) { useDays(Q); dropSim(); try { const p = Q.plans[today], fl = Q.flow[today] || (Q.flow[today] = { away: [], start: null, base: breaksFor(today, p.rhythm).slice() }); fl.base = fl.base || breaksFor(today, p.rhythm).slice(); fl.breaks = fl.base.filter(b => !awayFor(today).some(a => b[0] < a[0] + a[1] && b[0] + b[1] > a[0])); p.items.forEach(i => { if (!i.done && (i.fz || i.at == null)) { i.at = null; i.fz = 1; } }); const tl = timeline(p.items, today, p.rhythm, now); tl.rows.forEach(q => { if (q.i && !q.i.done) { q.i.at = q.at; q.i.pin = 1; } }); fl.breaks = usefulBreaks(tl); p.items = p.items.filter(i => i.done).concat(p.items.filter(i => !i.done).sort((a, b) => a.at - b.at)); return { end: tl.end, tot: minsOf(p.items), rows: rowsOf(Q, today, now) }; } finally { useDays(S); dropSim(); } }

// What Runway says back. Short, warm when she's tired, firm when she's dodging.
function speak({ f, first, type, p, cut, notes, film, end, doneIt, longer, newT, e, now, Q, today }) {
  const o = [], L = p.items.filter(i => !i.done), names = cut.filter(c => !c.sug).length, t = end ? clock(end) : '';
  if (f.off) return ['No study today. Rest properly, everything has moved and nothing is lost.'];
  if (f.slack) { o.push(L.length ? 'I hear you, but not zero. One block: ' + L[0].title + ', ' + hm(L[0].min) + '. After that, you choose.' : 'Nothing is waiting tonight, so rest without the guilt.'); }
  if (doneIt) o.push(doneIt.title + ' is done. ' + (L.length ? 'The rest moves earlier.' : 'That was the last one.')); else if (f.done) o.push('I couldn\'t find what you finished. Tick it in today\'s plan.');
  if (longer) o.push(f.extend + ' more minutes for ' + longer.title + '.' + (names ? ' Something smaller moves so your night doesn\'t.' : ' It still fits.')); else if (f.extend) o.push('There\'s nothing running to extend right now.');
  if (newT.length) { const n = newT[0]; o.push(n.date === addD(today, 1) ? SUBS[n.s].n + ' comes first today. Then sleep on time.' : 'The ' + SUBS[n.s].n + ' test is on your board.'); }
  if (!f.slack && e < 0) o.push(first ? 'Then today stays light' + (L.length ? ': ' + hm(minsOf(p.items)) + ', done by ' + t + '.' : '.') : (f.rest || e === -2 ? 'Rest first. ' : '') + (L.length ? 'Only what matters stays: ' + hm(minsOf(p.items)) + '.' : 'Nothing urgent is left, so stop here.'));
  if (e > 0) o.push('Good. This is a full day with real breaks in it, not a marathon.');
  if (film) o.push((L.length ? '' : 'You\'re clear. ') + (film[1] < 90 ? 'Your episode is at ' : 'Movie at ') + clock(film[0]) + (L.length ? ', once the work is done.' : '.'));
  if (f.away.some(a => a[1] != null)) o.push('I\'ve kept ' + f.away.filter(a => a[1] != null).map(a => clock(a[0]) + ' to ' + clock(a[0] + a[1])).join(' and ') + ' free.');
  if (f.home != null && type !== 'sun') o.push('You get time to breathe after ' + clock(f.home) + ', then we start.');
  if (f.cap) o.push(hm(f.cap) + ' it is, spent on what counts most.');
  if (f.rest && e >= 0) o.push('Take ' + hm(f.rest) + '. The plan picks up at ' + clock(Math.ceil(now / 5) * 5 + f.rest) + '.');
  if (!o.length) o.push(L.length ? 'Here\'s a steady day: ' + hm(minsOf(p.items)) + ', done by ' + t + '.' : 'Nothing is waiting today.');
  return o.slice(0, 3).concat(notes); }

// The approved timetable as real clock times, for the Chrome extension. Only study blocks; everything else is her own time.
function blocksOf(S, today) { const p = S.plans[today], q = S.tr && S.tr.slot, T = q && q.end ? [{ key: 'trends', from: q.end - q.min * 6e4, to: q.end, s: 'R', n: 'Weekly trends', title: 'Weekly trends', ch: '', open: ['dev', 'ai', 'video'] }] : []; if (!p || !p.ok) return T; const z = parseD(today); z.setHours(0, 0, 0, 0); return p.items.filter(i => !i.done && i.at != null).map(i => { const [k, a] = i.key.split(':'), t = k === 'own' ? S.tasks.find(t => t.id === a) : /^(learn|rev)$/.test(k) ? S.topics.find(t => t.id === a) : null, ch = /^(prep|crev)$/.test(k) ? a : t && t.ch; return { key: i.key, from: z.getTime() + i.at * 6e4, to: z.getTime() + (i.at + i.min) * 6e4, s: i.s, n: SUBS[i.s] ? SUBS[i.s].n : 'Your work', title: i.title, ch: ch && S.chapters[ch] ? S.chapters[ch].n : '' }; }).concat(T).sort((a, b) => a.from - b.from); }
if (typeof module !== 'undefined') module.exports = { understand, reshape, reflow, blocksOf, clockIn, minutesIn, activeItem };
