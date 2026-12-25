// Public page: agent pick, lock in, giveaways, predictions, scoreboard, mandi, player cards and the OBS overlay.
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const num = n => Number(n || 0).toLocaleString('en-IN');
const some = (n, one, many = one + 's') => num(n) + ' ' + (n === 1 ? one : many);
const dayName = (d, o = { weekday: 'long', day: 'numeric', month: 'long' }) => { const [y, m, x] = String(d).split('-').map(Number); return new Date(y, m - 1, x).toLocaleDateString('en-IN', o); };
const painted = {};
const paint = (sel, html) => { if (painted[sel] !== html) { painted[sel] = html; $(sel).innerHTML = html; } };
const face = id => `<span class="face" style="--t:${agentOf(id).tint}">${agentSvg(id)}</span>`;
const chip = w => `<span class="chip">${face(w.agent)}<span>${esc(w.name)}</span></span>`;
let toastTimer;
const toast = (msg, bad) => { const t = $('#toast'); t.textContent = msg; try { t.hidePopover(); t.showPopover(); } catch {} t.className = 'show' + (bad ? ' bad' : ''); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = '', 4200); };

const S = { home: null, by: 'month', board: [], card: null, me: store.get('me') || { handle: '', device: '' }, agent: store.get('agent') || 'veggie', justLocked: false, feed: null };
if (!S.me.device) { S.me.device = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); store.set('me', S.me); }

const hereToday = () => { const h = S.card?.history?.at(-1); return !!(S.home?.live && h && h.day === S.home.day && h.p); };
const HEAD = `<svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="6"/><path d="M10 1v5M10 14v5M1 10h5M14 10h5"/></svg>`;

function renderAgent(slam) {
  const st = $('#stage');
  paint('#stage', agentSvg(S.agent));
  if (slam) { st.classList.remove('in'); void st.offsetWidth; st.classList.add('in'); }
  paint('#pick', AGENTS.map(x => `<button type="button" data-do="agent" data-a="${x.id}" aria-pressed="${x.id === S.agent}" aria-label="${x.name}, ${x.role}" style="--t:${x.tint}">${agentSvg(x.id)}</button>`).join(''));
}
const agentLine = () => { const a = agentOf(S.agent); return `<div><div class="who"><b>${a.name}</b><span>${a.role}</span></div><p>${a.line}</p></div>`; };

function render() {
  const h = S.home;
  if (!h) return;
  paint('#headline', h.live
    ? `<span class="now">Live, ${num(h.present)} locked in</span><h1><span>Hazri</span><span>lagao</span></h1><p>${esc(h.title)}</p>`
    : `<span class="now off">Offline</span><h1><span>Hazri</span><span>lagao</span></h1><p>${h.day ? 'Last stream: ' + esc(h.title) : 'First stream coming soon'}</p>`);
  const fresh = S.feed && h.live ? h.bench.filter(b => !S.feed.includes(b.handle)).map(b => b.handle) : [];
  paint('#feed', h.live ? h.bench.slice(0, 5).map(b => `<li class="${fresh.includes(b.handle) ? 'new' : ''}"><b>${esc(b.name)}</b>${HEAD}<s>Absent</s></li>`).join('') : '');
  S.feed = h.bench.map(b => b.handle);

  if (hereToday()) {
    const c = S.card, s = h.settings, every = s.streak_every, on = every > 0 ? (c.streak % every || (c.streak ? every : 0)) : 0;
    paint('#slip', `<div class="done"><div class="tk locked${S.justLocked ? ' now' : ''}">Locked in</div>${agentLine()}
      <dl class="trio"><div><dt>Points</dt><dd>${num(c.points)}</dd></div><div><dt>Streak</dt><dd>${num(c.streak)}</dd></div><div><dt>Streams</dt><dd>${num(c.days)}</dd></div></dl>
      ${every > 1 && every <= 10 ? `<div><p style="margin-bottom:6px">${on === every ? 'ACE! Streak bonus done.' : `${some(every - on, 'more stream')} in a row for an ACE, +${num(s.streak_bonus)}`}</p><div class="pips">${Array.from({ length: every }, (_, i) => `<i class="${i < on ? 'on' : ''}"></i>`).join('')}</div></div>` : ''}
      <div class="two"><button type="button" class="btn plain small" data-do="mycard">My card</button><a class="btn small" style="display:grid;place-items:center;text-decoration:none" href="#headhunter">Warm up</a></div></div>`);
  } else if (h.live) {
    paint('#slip', `<form data-form="checkin">${agentLine()}
      <div class="two"><label>YouTube handle<input id="handle" name="handle" required minlength="3" maxlength="60" placeholder="@yourname" autocapitalize="off" autocomplete="username" spellcheck="false" value="${esc(S.me.handle)}"></label>
      <label>Code on stream<input class="code-in" id="hazriword" name="word" required maxlength="16" placeholder="${h.demo_code || 'ALOO427'}" autocomplete="off" autocapitalize="characters" spellcheck="false"></label></div>
      <button class="btn">Lock in</button>
      <p class="or">Or type <b>!present</b> in the YouTube chat.</p></form>`);
  } else {
    paint('#slip', `<div class="done">${agentLine()}<p class="dim">Hazri opens when Veggie goes live. Till then, warm up your aim.</p>
      <div class="two"><a class="btn small" style="display:grid;place-items:center;text-decoration:none" href="#headhunter">Warm up</a><a class="btn plain small" style="display:grid;place-items:center;text-decoration:none" href="${esc(HAZRI.channel)}">Channel</a></div></div>`);
  }
  S.justLocked = false;
  renderWin(); renderPoll(); renderAim(); renderBoard();

  $('#mandi').hidden = !h.rewards.length;
  paint('#purse', S.card ? `You have <b>${num(S.card.points)}</b> points` : 'Lock in to start earning');
  paint('#menu', h.rewards.map(r => `<li><h3>${esc(r.title)}</h3><p>${esc(r.note)}</p>
    <button type="button" class="btn small" data-do="redeem" data-id="${r.id}" aria-label="Get ${esc(r.title)} for ${r.cost} points">${num(r.cost)} pts</button></li>`).join(''));
  const s = h.settings;
  paint('#rules', `Every stream gives ${num(s.present)} points.` + (s.early > 0 && s.early_count > 0 ? ` First blood: the first ${num(s.early_count)} to lock in get ${num(s.early)} extra.` : '')
    + (s.streak_every > 0 && s.streak_bonus > 0 ? ` Come ${num(s.streak_every)} streams in a row for an ACE, ${num(s.streak_bonus)} extra.` : '') + ' Right predictions earn more. Spending points never drops your rank.');
  const mine = S.card ? rankNo(S.card.earned) : -1;
  paint('#ladder', RANKS.map((r, i) => `<li class="${i === mine ? 'you' : ''}">${crest(i)}<b>${r.name}</b>${i === mine ? 'You are here' : r.at ? num(r.at) + ' pts' : 'Start'}</li>`).join(''));
  const seen = new Set(), vods = [...(h.recent || []), ...(HAZRI.videos || [])].filter(v => /^[\w-]{11}$/.test(v.video) && !seen.has(v.video) && seen.add(v.video)).slice(0, 8);
  $('#streams').hidden = !vods.length;
  paint('#vods', vods.map(v => `<li><a href="https://www.youtube.com/watch?v=${v.video}"><img src="https://i.ytimg.com/vi/${v.video}/hqdefault.jpg" alt="" loading="lazy" width="480" height="270">${esc(v.title)}</a></li>`).join(''));
  $('#demoNote').hidden = api.live;
}

function renderWin() {
  const g = S.home.giveaway;
  $('#win').hidden = !g;
  if (!g) return;
  const me = S.card && g.winners.some(w => w.handle === S.card.handle);
  paint('#win', `<div class="wrap"><div><h2>${me ? 'Tu jeet gaya!' : esc(g.prize) + ' giveaway'}</h2><p>${me ? 'You won ' + esc(g.prize) + '. Say hi in the YouTube chat to claim it.' : g.winners.length === 1 ? 'Winner from today\'s hazri' : 'Winners from today\'s hazri'}</p></div><div class="wins">${g.winners.map(chip).join('')}</div></div>`);
}
function pollHtml(p, mine, asButtons) {
  const total = p.counts.reduce((a, b) => a + b, 0);
  return p.options.map((o, i) => {
    const w = total ? Math.round(p.counts[i] / total * 100) : 0, tag = asButtons ? 'button' : 'div';
    return `<${tag} ${asButtons ? `type="button" data-do="vote" data-c="${i + 1}" ${p.open ? '' : 'disabled'}` : ''} class="opt${mine === i + 1 ? ' mine' : ''}${p.answer === i + 1 ? ' right' : ''}" style="--w:${w}%"><span>${i + 1}. ${esc(o)}</span><span>${w}%</span></${tag}>`;
  }).join('');
}
function renderPoll() {
  const p = S.home.poll;
  $('#poll').hidden = !p;
  if (!p) return;
  const total = p.counts.reduce((a, b) => a + b, 0);
  const note = p.answer ? `Result: ${esc(p.options[p.answer - 1])}.${p.reward ? ` Everyone who called it got ${num(p.reward)} points.` : ''}`
    : !p.open ? 'Voting is closed.' : `${p.kind === 'predict' && p.reward ? `Call it right for ${num(p.reward)} points. ` : ''}Tap here or type the number in YouTube chat.`;
  paint('#poll', `<div class="wrap"><h2>${esc(p.question)}</h2><div class="opts">${pollHtml(p, S.card?.vote, true)}</div><p>${note} ${some(total, 'vote')} so far.</p></div>`);
}
function renderAim() {
  const a = S.home.aim || [];
  paint('#aimers', a.length ? a.map(v => `<li>${face(v.agent)}<span>${esc(v.name)}</span><b>${num(v.best)}</b></li>`).join('') : '<li class="empty" style="display:block">No scores yet this week. Take the first spot.</li>');
}
function renderBoard() {
  document.querySelectorAll('[data-by]').forEach(b => b.setAttribute('aria-pressed', b.dataset.by === S.by));
  paint('#board', S.board.length ? S.board.map((v, i) => `<button type="button" class="row${i === 0 ? ' mvp' : ''}${v.handle === S.card?.handle ? ' me' : ''}" data-do="open" data-h="${esc(v.handle)}">
    <span class="n">${i + 1}</span>${face(v.agent)}<span><b>${esc(v.name)}</b><small>${i === 0 ? 'MVP, ' : ''}${rankOf(v.earned).name}, ${some(v.days, 'stream')}</small></span>${crest(rankNo(v.earned))}<span class="pts">${num(v.score)}</span></button>`).join('')
    : `<p class="empty">Nobody is on this list yet. Lock in on the next stream and take the top spot.</p>`);
}

function badges(c) {
  const pct = c.possible ? c.days / c.possible : 0;
  return [[c.days >= 1, 'First hazri'], [c.firsts >= 1, 'First blood'], [c.best >= 5, 'Ace: 5 in a row'], [c.best >= 10, 'Double ace: 10 in a row'], [c.best >= 25, 'Unkillable: 25 in a row'],
    [c.days >= 25, '25 streams'], [c.days >= 50, '50 streams'], [c.days >= 100, '100 streams'], [c.correct >= 3, 'Baba ji: 3 right calls'], [c.aim >= 25, 'Headhunter'], [c.possible >= 10 && pct >= .9, '90% attendance']].filter(b => b[0]).map(b => b[1]);
}
function openCard(c) {
  const no = rankNo(c.earned), r = RANKS[no], n = nextRank(c.earned), pct = c.possible ? Math.round(c.days / c.possible * 100) : 0, b = badges(c), a = agentOf(c.agent);
  $('#card').innerHTML = `<div class="rc-top" style="--t:${a.tint}">${agentSvg(c.agent)}<div><h2>${esc(c.name)}</h2><p>${a.name} main</p></div><button type="button" class="x" data-do="close" aria-label="Close">×</button></div>
    <div class="rc"><dl class="trio"><div><dt>Attendance</dt><dd>${pct}%</dd></div><div><dt>Streak</dt><dd>${num(c.streak)}</dd></div><div><dt>Points</dt><dd>${num(c.points)}</dd></div></dl>
    <div class="next">${crest(no)}<div><h3>${r.name}</h3>${n ? `<div class="bar"><i style="width:${Math.round((c.earned - r.at) / (n.at - r.at) * 100)}%"></i></div><p class="dim">${num(n.at - c.earned)} points to ${n.name}</p>` : '<p class="dim">Top rank reached</p>'}</div></div>
    <div><h3>Last ${some(c.history.length, 'stream')}</h3><div class="pa">${c.history.map(h => `<i class="${h.p ? 'p' : ''}" title="${dayName(h.day)}: ${esc(h.title)}">${h.p ? 'P' : 'A'}</i>`).join('')}</div></div>
    ${b.length ? `<ul class="badges">${b.map(x => `<li>${x}</li>`).join('')}</ul>` : ''}
    ${c.waiting.length ? `<p><b>Waiting for Veggie:</b> ${c.waiting.map(esc).join(', ')}</p>` : ''}
    ${c.log.length ? `<div><h3>Recent points</h3><ul class="log">${c.log.map(l => `<li><span>${esc(l.reason)}</span><b>${l.amount > 0 ? '+' : ''}${num(l.amount)}</b></li>`).join('')}</ul></div>` : ''}</div>`;
  if (!$('#card').open) $('#card').showModal();
}

const refreshMe = async () => { if (S.me.handle) { S.card = await api.call('card', { p_handle: S.me.handle }); if (S.card && hereToday() && S.card.agent !== S.agent) { S.agent = S.card.agent; renderAgent(); } } };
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
  const changed = was.live !== p.live || was.stream !== p.stream || was.poll?.answer !== p.poll?.answer, draw = p.giveaway && p.giveaway.id !== was.giveaway?.id;
  S.home = { ...was, ...p };
  beats++;
  if (draw) reveal(p.giveaway);
  if (changed || beats % 15 === 0) return loadHome();
  if (p.live && !hereToday() && beats % 3 === 0) await refreshMe();   // picks up a !present typed in chat
  render();
}
// Giveaway reveal: names roll, then the winners show. Used by viewers and by the streamer.
function reveal(g, pool) {
  const d = $('#card'), names = pool?.length ? pool : [...S.board, ...(S.home?.bench || []), ...g.winners];
  const done = () => d.innerHTML = `<div class="draw"><h2>${esc(g.prize)}</h2><div class="wins">${g.winners.map(chip).join('')}</div><p>${g.winners.some(w => w.handle === S.card?.handle) ? 'Tu jeet gaya! Say hi in the YouTube chat to claim it.' : 'GG! Hazri lagate raho, agla tumhara.'}</p><button type="button" class="btn" data-do="close">Close</button></div>`;
  if (!d.open) d.showModal();
  if (matchMedia('(prefers-reduced-motion:reduce)').matches || names.length < 2) return done();
  let i = 0;
  const spin = () => { if (!d.open) return; if (++i > 22) return done(); const v = names[Math.floor(Math.random() * names.length)]; d.innerHTML = `<div class="draw"><h2>${esc(g.prize)}</h2>${face(v.agent)}<h3>${esc(v.name)}</h3></div>`; setTimeout(spin, 50 + i * i * .7); };
  spin();
}

// Clicks and forms are handled in one place. Every action shows errors as a toast.
const actions = {
  agent: async el => {
    S.agent = el.dataset.a; store.set('agent', S.agent); renderAgent(true);
    if (S.card && hereToday()) S.card = await api.call('pick_agent', { p_handle: S.me.handle, p_device: S.me.device, p_agent: S.agent });
    const v = ['handle', 'hazriword'].map(i => document.getElementById(i)?.value);
    render();
    ['handle', 'hazriword'].forEach((i, n) => { const f = document.getElementById(i); if (f && v[n] != null) f.value = v[n]; });
    document.querySelector(`[data-a="${S.agent}"]`)?.focus({ preventScroll: true });
  },
  play: () => game.start(),
  by: async el => { S.by = el.dataset.by; S.board = await api.call('board', { p_by: S.by }); renderBoard(); },
  open: async el => { const c = await api.call('card', { p_handle: el.dataset.h }); c ? openCard(c) : toast('That viewer is no longer on the list.', true); },
  mycard: async () => {
    await refreshMe();
    if (S.card) return openCard(S.card);
    $('#card').innerHTML = `<div class="rc-top">${agentSvg(S.agent)}<div><h2>Player card</h2><p>Look up any viewer</p></div><button type="button" class="x" data-do="close" aria-label="Close">×</button></div>
      <form class="rc" data-form="lookup"><label>YouTube handle<input id="lookup" name="handle" required placeholder="@yourname" autocapitalize="off" spellcheck="false"></label><button class="btn">Show card</button></form>`;
    $('#card').showModal();
  },
  close: () => $('#card').close(),
  vote: async el => {
    if (!S.card) throw new Error('Lock in first, then vote.');
    S.home = { ...S.home, ...await api.call('vote', { p_handle: S.me.handle, p_device: S.me.device, p_choice: +el.dataset.c }) };
    S.card.vote = +el.dataset.c; render();
  },
  redeem: async el => {
    if (!S.card) throw new Error('Lock in first, then spend your points.');
    const r = S.home.rewards.find(x => x.id === +el.dataset.id);
    if (!sure(el, 'Tap again to buy')) return;
    S.card = await api.call('redeem', { p_handle: S.me.handle, p_device: S.me.device, p_reward: r.id });
    toast(r.title + ' requested. Veggie will see it on stream.'); render();
  }
};
const forms = {
  checkin: async f => {
    const handle = f.elements.handle.value.trim(), r = await api.call('check_in', { p_handle: handle, p_code: f.elements.word.value, p_device: S.me.device });
    S.me.handle = r.card.handle; store.set('me', S.me); S.card = r.card; S.justLocked = true;
    S.card = await api.call('pick_agent', { p_handle: S.me.handle, p_device: S.me.device, p_agent: S.agent });
    navigator.vibrate?.([40, 40, 90]); renderAgent(true);
    toast(r.already ? 'You were already locked in today.' : `+${num(r.gained)} Veggie Points${r.pos <= S.home.settings.early_count ? '. First blood!' : ''}`);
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
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target; run(forms[f.dataset.form], f, f.querySelector('button:not([type=button])')); });
$('#card').addEventListener('click', e => { if (e.target === $('#card')) $('#card').close(); });

// OBS overlay: code, count, the newest arrival, live prediction and giveaway winners
async function overlay(key) {
  document.body.classList.add('obs'); document.documentElement.style.colorScheme = 'normal'; $('#overlay').hidden = false;
  const tick = async () => {
    try {
      const h = await api.call('stream_overlay', { p_key: key }), p = h.poll, g = h.giveaway, last = h.bench[0];
      if (g && S.gid !== g.id) { S.gid = g.id; S.gUntil = Date.now() + 90000; }
      paint('#overlay', !h.live ? '' : `<div class="ov">${g && Date.now() < S.gUntil ? `<div class="ov-win"><h2>${esc(g.prize)}</h2><div class="wins">${g.winners.slice(0, 6).map(chip).join('')}</div></div>`
        : p && (p.open || p.answer) ? `<div class="ov-poll"><h3>${esc(p.question)}</h3>${pollHtml(p, null, false)}<span>${p.open ? 'Type the number in chat' : 'Result is out'}</span></div>` : ''}
        <div class="ov-main">${face(last?.agent)}<div><span>${last ? esc(last.name) + ' locked in' : 'Hazri lagao'}</span><div class="big">${esc(h.code)}</div><span>or type !present in chat</span></div><div class="c"><div class="big">${num(h.present)}</div><span>present</span></div></div></div>`);
    } catch (e) { paint('#overlay', `<div class="ov"><div class="ov-poll">${esc(e.message)}</div></div>`); }
  };
  tick(); setInterval(tick, 6000);
}

function route() {
  const streamer = location.hash === '#streamer';
  $('#panel').hidden = !streamer; $('#site').hidden = streamer;
  if (streamer) panel.open(); else { panel.close(); const t = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (t && $('#site').contains(t)) t.scrollIntoView(); }
}
paint('#brandIcon', agentSvg('veggie')); $('#yt').href = HAZRI.channel; if (HAZRI.crosshair) $('#cross').href = HAZRI.crosshair; if (HAZRI.socials) $('#soc').href = HAZRI.socials;
if (location.hash.startsWith('#overlay-')) overlay(location.hash.slice(9));
else {
  renderAgent(true); game.ready();
  addEventListener('hashchange', () => { route(); if (location.hash !== '#streamer') loadHome().catch(() => {}); });
  loadHome().catch(e => { paint('#slip', `<div class="done"><h3>Could not connect</h3><p>${esc(e.message)}</p></div>`); }).finally(route);
  setInterval(() => beat().catch(() => {}), api.live ? 20000 : 7000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) beat().catch(() => {}); });
}
