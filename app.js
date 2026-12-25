// Public page: check-in, poll, toppers, canteen, report cards and the OBS overlay.
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = n => Number(n || 0).toLocaleString('en-IN');
const some = (n, one, many = one + 's') => num(n) + ' ' + (n === 1 ? one : many);
const dayName = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => { const [y, m, x] = String(d).split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString('en-IN', o); };
const painted = {};
const paint = (sel, html) => { if (painted[sel] !== html) { painted[sel] = html; $(sel).innerHTML = html; } };
let toastTimer;
const toast = (msg, bad) => { const t = $('#toast'); t.textContent = msg; try { t.hidePopover(); t.showPopover(); } catch {} t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = '', 4200); };

const S = { home: null, by: 'month', board: [], card: null, me: store.get('me') || { handle: '', device: '' }, stampNow: false, bench: null };
if (!S.me.device) { S.me.device = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); store.set('me', S.me); }

const hereToday = () => { const h = S.card?.history?.at(-1); return !!(S.home?.live && h && h.day === S.home.day && h.p); };

function render() {
  const h = S.home;
  if (!h) return;
  // Blackboard
  paint('#blackboard', h.live
    ? `<div class="count"><b>${num(h.present)}</b>present</div><span class="pill">Live</span><h1>Aaj ki hazri</h1><p>${esc(h.title)}<br>${dayName(h.day)}</p>`
    : `<span class="pill off">Class is off</span><h1>Aaj ki hazri</h1><p>${h.day ? `Last class: ${esc(h.title)}, ${dayName(h.day, { day: 'numeric', month: 'long' })}. ${num(h.present)} came.` : 'The first class has not started yet.'}</p>`);
  // Bench: the latest arrivals, or the whole vegetable class when offline
  const fresh = S.bench && h.live ? h.bench.filter(b => !S.bench.includes(b.handle)).map(b => b.handle) : [];
  paint('#bench', h.live && h.bench.length
    ? h.bench.map(b => `<button type="button" class="seat${fresh.includes(b.handle) ? ' new' : ''}" data-do="open" data-h="${esc(b.handle)}" aria-label="Report card of ${esc(b.name)}">${veg(rankOf(b.earned).kind)}<span><i>${esc(b.name)}</i></span></button>`).join('')
    : RANKS.slice(1).map(r => `<div class="seat">${veg(r.kind)}<span><i>${r.name}</i></span></div>`).join(''));
  S.bench = h.bench.map(b => b.handle);
  // Attendance slip
  if (hereToday()) {
    const c = S.card;
    paint('#slip', `<div class="stamped"><div class="stamp${S.stampNow ? ' now' : ''}">Present</div><h2>Hazri lag gayi, ${esc(c.name)}</h2>
      <dl class="trio"><div><dt>Points</dt><dd>${num(c.points)}</dd></div><div><dt>Streak</dt><dd>${num(c.streak)}</dd></div><div><dt>Days</dt><dd>${num(c.days)}</dd></div></dl>
      <button type="button" class="btn plain" data-do="mycard">Open my report card</button></div>`);
  } else if (h.live) {
    paint('#slip', `<form data-form="checkin"><h2>Mark yourself present</h2>
      <label>YouTube handle<input id="handle" name="handle" required minlength="3" maxlength="60" placeholder="@yourname" autocapitalize="off" autocomplete="username" spellcheck="false" value="${esc(S.me.handle)}"></label>
      <label>Code shown on stream<input class="code-in" id="hazriword" name="word" required maxlength="16" placeholder="${h.demo_code ? 'Demo code: ' + h.demo_code : 'Like ALOO427'}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label>
      <button class="btn">Present, sir!</button>
      <p class="or">Or type <b>!present</b> in the YouTube chat.</p></form>`);
  } else {
    paint('#slip', `<div class="stamped"><h2>Hazri opens when Veggie goes live</h2><p>Come back during the stream, get the code from the screen and mark yourself present.</p>
      <a class="btn" style="display:grid;place-items:center;text-decoration:none" href="${esc(HAZRI.channel)}">Open the channel</a>
      <button type="button" class="link" data-do="mycard">See a report card</button></div>`);
  }
  S.stampNow = false;
  renderPoll(); renderBoard();
  // Canteen
  $('#canteen').hidden = !h.rewards.length;
  paint('#purse', S.card ? `You have <b>${num(S.card.points)}</b> Veggie Points` : 'Spend your Veggie Points here');
  paint('#menu', h.rewards.map(r => `<li><div><h3>${esc(r.title)}</h3><p>${esc(r.note)}</p></div>
    <button type="button" class="btn small" data-do="redeem" data-id="${r.id}" aria-label="Get ${esc(r.title)} for ${r.cost} points">${num(r.cost)} pts</button></li>`).join(''));
  const s = h.settings;
  paint('#rules', `Every stream you attend gives ${num(s.present)} points.` + (s.early > 0 && s.early_count > 0 ? ` The first ${num(s.early_count)} to arrive get ${num(s.early)} extra.` : '')
    + (s.streak_every > 0 && s.streak_bonus > 0 ? ` Come ${num(s.streak_every)} streams in a row for a bonus of ${num(s.streak_bonus)}.` : '') + ' Right predictions and good moments on stream earn more. Spending points never lowers your rank.');
  paint('#ladder', RANKS.map(r => `<li>${veg(r.kind)}<b>${r.name}</b>${r.at ? num(r.at) + ' pts' : 'Start here'}</li>`).join(''));
  $('#demoNote').hidden = api.live;
}

function pollHtml(p, mine, asButtons) {
  const total = p.counts.reduce((a, b) => a + b, 0);
  return p.options.map((o, i) => {
    const n = p.counts[i], w = total ? Math.round(n / total * 100) : 0, tag = asButtons ? 'button' : 'div';
    return `<${tag} ${asButtons ? `type="button" data-do="vote" data-c="${i + 1}" ${p.open ? '' : 'disabled'}` : ''} class="opt${mine === i + 1 ? ' mine' : ''}${p.answer === i + 1 ? ' right' : ''}" style="--w:${w}%"><span>${i + 1}. ${esc(o)}</span><span>${w}%</span></${tag}>`;
  }).join('');
}
function renderPoll() {
  const p = S.home.poll;
  $('#poll').hidden = !p;
  if (!p) return;
  const total = p.counts.reduce((a, b) => a + b, 0), mine = S.card?.vote;
  const note = p.answer ? `Result: ${esc(p.options[p.answer - 1])}.${p.reward ? ` Everyone who called it got ${num(p.reward)} points.` : ''}`
    : !p.open ? 'Voting is closed.' : `${p.kind === 'predict' && p.reward ? `Call it right for ${num(p.reward)} points. ` : ''}Tap here or type the number in YouTube chat.`;
  paint('#poll', `<div class="wrap"><h2>${esc(p.question)}</h2><div class="opts">${pollHtml(p, mine, true)}</div><p>${note} ${some(total, 'vote')} so far.</p></div>`);
}
function renderBoard() {
  document.querySelectorAll('[data-by]').forEach(b => b.setAttribute('aria-pressed', b.dataset.by === S.by));
  paint('#board', S.board.length ? S.board.map((v, i) => `<button type="button" class="row${v.handle === S.card?.handle ? ' me' : ''}" data-do="open" data-h="${esc(v.handle)}">
    <span class="n">${i + 1}</span>${veg(rankOf(v.earned).kind)}<span><b>${esc(v.name)}</b><small>${rankOf(v.earned).name}, ${some(v.days, 'day')} present</small></span><span class="pts">${num(v.score)}</span></button>`).join('')
    : `<p class="empty">No one is on this list yet. The next stream can change that.</p>`);
}

function badges(c) {
  const pct = c.possible ? c.days / c.possible : 0;
  return [[c.days >= 1, 'First day'], [c.firsts >= 1, 'First bench'], [c.best >= 5, '5 in a row'], [c.best >= 10, '10 in a row'], [c.best >= 25, '25 in a row'],
    [c.days >= 25, '25 days'], [c.days >= 50, '50 days'], [c.days >= 100, '100 days'], [c.correct >= 3, 'Baba ji (3 right calls)'], [c.possible >= 10 && pct >= .9, '90% attendance']].filter(b => b[0]).map(b => b[1]);
}
function openCard(c) {
  const r = rankOf(c.earned), n = nextRank(c.earned), pct = c.possible ? Math.round(c.days / c.possible * 100) : 0, b = badges(c);
  $('#card').innerHTML = `<div class="rc-top">${veg(r.kind)}<div><h2>${esc(c.name)}</h2><p>${r.name}</p></div><button type="button" class="x" data-do="close" aria-label="Close">×</button></div>
    <div class="rc"><dl class="trio"><div><dt>Attendance</dt><dd>${pct}%</dd></div><div><dt>Streak</dt><dd>${num(c.streak)}</dd></div><div><dt>Points</dt><dd>${num(c.points)}</dd></div></dl>
    <div>${n ? `<b>${num(n.at - c.earned)} points to ${n.name}</b><div class="bar"><i style="width:${Math.round((c.earned - r.at) / (n.at - r.at) * 100)}%"></i></div>` : '<b>Top rank reached</b>'}
      <p class="dim">${num(c.earned)} earned in total. Best streak ${num(c.best)}.</p></div>
    <div><h3>Last ${some(c.history.length, 'stream')}</h3><div class="pa" style="margin-top:8px">${c.history.map(h => `<i class="${h.p ? 'p' : ''}" title="${dayName(h.day)}: ${esc(h.title)}">${h.p ? 'P' : 'A'}</i>`).join('')}</div></div>
    ${b.length ? `<ul class="badges">${b.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
    ${c.waiting.length ? `<p><b>Waiting for Veggie:</b> ${c.waiting.map(esc).join(', ')}</p>` : ''}
    ${c.log.length ? `<div><h3>Recent points</h3><ul class="log">${c.log.map(l => `<li><span>${esc(l.reason)}</span><b>${l.amount > 0 ? '+' : ''}${num(l.amount)}</b></li>`).join('')}</ul></div>` : ''}</div>`;
  if (!$('#card').open) $('#card').showModal();
}

const refreshMe = async () => { if (S.me.handle) S.card = await api.call('card', { p_handle: S.me.handle }); };
async function loadHome() {
  const [h] = await Promise.all([api.call('home'), refreshMe()]);
  S.home = h;
  S.board = S.by === 'month' ? h.board : await api.call('board', { p_by: S.by });
  render();
}
let beats = 0;
async function beat() {                       // light refresh; nothing is fetched while the tab is hidden
  if (document.hidden || !S.home || location.hash.startsWith('#streamer')) return;
  if (!api.live) demo.join();
  const was = S.home, p = await api.call('pulse');
  const changed = was.live !== p.live || was.stream !== p.stream || was.poll?.answer !== p.poll?.answer;
  S.home = { ...was, ...p };
  beats++;
  if (changed || beats % 15 === 0) return loadHome();
  if (p.live && !hereToday() && beats % 3 === 0) await refreshMe();   // picks up a !present typed in chat
  render();
}

// Clicks and forms are handled in one place. Every action shows errors as a toast.
const actions = {
  by: async el => { S.by = el.dataset.by; S.board = await api.call('board', { p_by: S.by }); renderBoard(); },
  open: async el => { const c = await api.call('card', { p_handle: el.dataset.h }); c ? openCard(c) : toast('That viewer is no longer on the list.', true); },
  mycard: async () => {
    await refreshMe();
    if (S.card) return openCard(S.card);
    $('#card').innerHTML = `<div class="rc-top">${veg('dhaniya')}<div><h2>Report card</h2><p>Look up any viewer</p></div><button type="button" class="x" data-do="close" aria-label="Close">×</button></div>
      <form class="rc" data-form="lookup"><label>YouTube handle<input id="lookup" name="handle" required placeholder="@yourname" autocapitalize="off" spellcheck="false"></label><button class="btn">Show report card</button></form>`;
    $('#card').showModal();
  },
  close: () => $('#card').close(),
  vote: async el => {
    if (!S.card) throw new Error('Mark yourself present first, then vote.');
    S.home = { ...S.home, ...await api.call('vote', { p_handle: S.me.handle, p_device: S.me.device, p_choice: +el.dataset.c }) };
    S.card.vote = +el.dataset.c; render();
  },
  redeem: async el => {
    if (!S.card) throw new Error('Mark yourself present first, then spend your points.');
    const r = S.home.rewards.find(x => x.id === +el.dataset.id);
    if (!sure(el, `Tap again to spend ${num(r.cost)}`)) return;
    S.card = await api.call('redeem', { p_handle: S.me.handle, p_device: S.me.device, p_reward: r.id });
    toast(r.title + ' requested. Veggie will see it on stream.'); render();
  }
};
const forms = {
  checkin: async f => {
    const handle = f.elements.handle.value.trim(), r = await api.call('check_in', { p_handle: handle, p_code: f.elements.word.value, p_device: S.me.device });
    S.me.handle = r.card.handle; store.set('me', S.me); S.card = r.card; S.stampNow = true;
    toast(r.already ? 'You were already present today.' : `+${num(r.gained)} Veggie Points${r.pos <= S.home.settings.early_count ? '. First bench!' : ''}`);
    S.home = { ...S.home, ...await api.call('pulse') };
    S.board = await api.call('board', { p_by: S.by }); render();
  },
  lookup: async f => { const c = await api.call('card', { p_handle: f.elements.handle.value }); if (!c) throw new Error('No viewer with that handle yet.'); openCard(c); }
};
function sure(el, label) {                    // two taps for anything that is hard to undo
  const back = () => { delete el.dataset.sure; el.innerHTML = el.was; };
  if (el.dataset.sure) { back(); return true; }
  el.was = el.innerHTML; el.dataset.sure = 1; el.textContent = label;
  setTimeout(() => { if (el.dataset.sure) back(); }, 4000);
  return false;
}
async function run(fn, el, btn) {
  if (btn?.disabled) return;
  if (btn) btn.disabled = true;
  try { await fn(el); } catch (e) { toast(e.message || 'Something went wrong.', true); }
  finally { if (btn) btn.disabled = false; }
}
document.addEventListener('click', e => { const el = e.target.closest('[data-do]'); if (el) run(actions[el.dataset.do], el, el.matches('button') ? el : null); });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target; run(forms[f.dataset.form], f, f.querySelector('.btn')); });
$('#card').addEventListener('click', e => { if (e.target === $('#card')) $('#card').close(); });

// OBS overlay
async function overlay(key) {
  document.body.classList.add('obs'); $('#overlay').hidden = false;
  const tick = async () => {
    try {
      const h = await api.call('stream_overlay', { p_key: key }), p = h.poll;
      paint('#overlay', !h.live ? '' : `<div class="ov">${p && (p.open || p.answer) ? `<div class="ov-poll"><div>${esc(p.question)}</div>${pollHtml(p, null, false)}<span>${p.open ? 'Type the number in chat' : p.answer ? 'Result is out' : ''}</span></div>` : ''}
        <div class="ov-main">${veg('veggie')}<div><span>Hazri code</span><b>${esc(h.code)}</b><span>or type !present in chat</span></div><div class="c"><b>${num(h.present)}</b><span>present</span></div></div></div>`);
    } catch (e) { paint('#overlay', `<div class="ov"><div class="ov-poll">${esc(e.message)}</div></div>`); }
  };
  tick(); setInterval(tick, 6000);
}

function route() {
  const streamer = location.hash === '#streamer';
  $('#panel').hidden = !streamer; $('#site').hidden = streamer;
  if (streamer) panel.open(); else { panel.close(); const t = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (t && $('#site').contains(t)) t.scrollIntoView(); }
}
paint('#brandIcon', veg('veggie')); $('#yt').href = HAZRI.channel;
if (location.hash.startsWith('#overlay-')) overlay(location.hash.slice(9));
else {
  addEventListener('hashchange', () => { route(); if (location.hash !== '#streamer') loadHome().catch(() => {}); });
  loadHome().catch(e => { paint('#slip', `<div class="stamped"><h2>The register did not open</h2><p>${esc(e.message)}</p></div>`); }).finally(route);
  setInterval(() => beat().catch(() => {}), api.live ? 20000 : 7000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) beat().catch(() => {}); });
}
