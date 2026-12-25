// Demo mode: the same calls as the database, kept in memory with sample viewers.
const demo = (() => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const ago = n => { const d = new Date(); d.setDate(d.getDate() - n); return iso(d); };
  const norm = s => String(s || '').toLowerCase().replace(/^\s*@+|\s+/g, '').slice(0, 60);
  const code = () => ['ALOO', 'TAMATAR', 'MIRCHI', 'GAJAR', 'BAINGAN', 'KADDU', 'BHINDI', 'GOBI'][Math.floor(Math.random() * 8)] + (100 + Math.floor(Math.random() * 900));
  const fail = m => { throw new Error(m); };
  let id = 100;
  const D = {
    settings: { present: 10, early: 10, early_count: 3, streak_every: 5, streak_bonus: 25, auto: 'everyone' },
    private: { overlay_key: 'demo', yt_key: '' },
    viewers: [], streams: [], att: [], ledger: [], polls: [], votes: [], requests: [], giveaways: [], aim: [],
    rewards: [
      { id: 1, title: 'Shoutout on stream', note: 'Veggie calls out your name live', cost: 50, active: true },
      { id: 2, title: 'Pick my agent', note: 'You choose who I play next match', cost: 150, active: true },
      { id: 3, title: 'Dare for one round', note: 'Sheriff only, no util, you decide', cost: 250, active: true },
      { id: 4, title: 'Play a match with me', note: 'One game in the squad', cost: 600, active: true }]
  };
  const liveS = () => D.streams.find(s => s.live);
  const byDay = () => [...D.streams].sort((a, b) => a.day < b.day ? -1 : 1);
  const viewer = h => D.viewers.find(v => v.handle === norm(h));
  const sum = (v, f) => D.ledger.filter(l => l.v === v.id && f(l)).reduce((a, l) => a + l.amount, 0);
  const real = l => !['redeem', 'refund'].includes(l.kind);
  const add = (v, amount, kind, reason, s, at) => D.ledger.push({ id: ++id, v: v.id, amount, kind, reason, s: s?.id, at: at || new Date().toISOString() });
  const recount = v => {
    let run = 0, best = 0, days = 0, last = 0, lastRun = 0;
    byDay().forEach(s => { if (D.att.some(a => a.s === s.id && a.v === v.id)) { run++; days++; last = s.day; lastRun = run; best = Math.max(best, run); } else run = 0; });
    Object.assign(v, { points: sum(v, () => true), earned: Math.max(0, sum(v, real)), days, best, streak: lastRun, last,
      correct: D.votes.filter(x => x.v === v.id && D.polls.find(p => p.id === x.p)?.answer === x.c).length });
  };
  const alive = v => { const done = byDay().filter(s => !s.live).pop(); return v.last && (!done || v.last >= done.day) ? v.streak : 0; };
  const newViewer = h => { const v = { id: ++id, handle: norm(h), name: String(h).trim().replace(/^@+/, '').slice(0, 40), device: null, agent: ['veggie','soya','mirchi','laung','baingan','gobi'][D.viewers.length % 6] }; D.viewers.push(v); recount(v); return v; };
  const mark = (s, v, how) => {
    if (D.att.some(a => a.s === s.id && a.v === v.id)) return { already: true, gained: 0 };
    const pos = 1 + Math.max(0, ...D.att.filter(a => a.s === s.id).map(a => a.pos)), at = s.live ? undefined : s.day + 'T12:00:00Z', C = D.settings;
    D.att.push({ s: s.id, v: v.id, pos, how });
    let gained = C.present;
    add(v, C.present, 'present', 'Present', s, at);
    if (s.live && how !== 'manual' && pos <= C.early_count && C.early > 0) { add(v, C.early, 'early', 'First blood, number ' + pos + ' to lock in', s); gained += C.early; }
    recount(v);
    if (s.live && C.streak_every > 0 && v.streak % C.streak_every === 0 && C.streak_bonus > 0) { add(v, C.streak_bonus, 'streak', v.streak + ' streams in a row', s); gained += C.streak_bonus; recount(v); }
    return { already: false, gained, pos, streak: v.streak };
  };
  const pollOut = () => { const p = D.polls.at(-1); return p ? { ...p, counts: p.options.map((_, i) => D.votes.filter(v => v.p === p.id && v.c === i + 1).length) } : null; };
  const brief = v => ({ id: v.id, name: v.name, handle: v.handle, agent: v.agent, earned: v.earned, points: v.points, days: v.days, streak: alive(v), linked: !!v.device });
  const attended = s => D.att.filter(a => a.s === s?.id).sort((a, b) => b.pos - a.pos);
  const V = i => D.viewers.find(v => v.id === i);
  const who = (h, d) => { const v = viewer(h); if (!v || !v.device || v.device !== d) fail("Lock in with today's code first."); return v; };
  const doVote = (v, c) => { const p = D.polls.at(-1); if (!p?.open) fail('Voting is closed right now.'); D.votes = D.votes.filter(x => !(x.p === p.id && x.v === v.id)); D.votes.push({ p: p.id, v: v.id, c }); };

  const aimTop = () => [...D.aim].sort((a, b) => b.best - a.best).slice(0, 5).map(a => ({ ...brief(V(a.v)), best: a.best }));

  const F = {
    pulse() {
      const s = liveS() || byDay().pop();
      return { live: !!s?.live, stream: s?.id, day: s?.day, title: s?.title, video: s?.video, present: attended(s).length, bench: attended(s).slice(0, 6).map(a => brief(V(a.v))), poll: pollOut(), giveaway: D.giveaways.at(-1) || null };
    },
    board({ p_by = 'month' }) {
      const m = iso(new Date()).slice(0, 7);
      return D.viewers.map(v => ({ ...brief(v), score: p_by === 'all' ? v.earned : p_by === 'streak' ? alive(v) : sum(v, l => real(l) && l.at.slice(0, 7) === m) }))
        .filter(v => v.score > 0).sort((a, b) => b.score - a.score || b.days - a.days || (a.name < b.name ? -1 : 1)).slice(0, 50);
    },
    home() {
      return { ...F.pulse(), settings: D.settings, board: F.board({}), aim: aimTop(), recent: [], streams: D.streams.length, viewers: D.viewers.length,
        rewards: D.rewards.filter(r => r.active).sort((a, b) => a.cost - b.cost).map((r, i) => ({ ...r, n: i + 1 })), demo_code: liveS()?.code };
    },
    card({ p_handle }) {
      const v = viewer(p_handle); if (!v) return null;
      const all = byDay(), was = s => D.att.some(a => a.s === s.id && a.v === v.id), first = all.find(was);
      return { ...brief(v), aim: D.aim.find(a => a.v === v.id)?.best ?? null, best: v.best, correct: v.correct, possible: first ? all.filter(s => s.day >= first.day).length : 0,
        firsts: D.att.filter(a => a.v === v.id && a.pos === 1 && a.how !== 'manual').length, vote: D.votes.find(x => x.v === v.id && x.p === D.polls.at(-1)?.id)?.c ?? null,
        history: all.slice(-30).map(s => ({ day: s.day, title: s.title, p: was(s) })), log: D.ledger.filter(l => l.v === v.id).slice(-8).reverse(),
        waiting: D.requests.filter(r => r.v === v.id && r.status === 'waiting').map(r => r.title) };
    },
    check_in({ p_handle, p_code, p_device }) {
      const s = liveS(), h = norm(p_handle);
      if (!s) fail('Veggie is offline. Hazri opens when the stream starts.');
      if (h.length < 3 || /[<>"'&/\\]/.test(h)) fail('Type your YouTube handle, for example @yourname.');
      if (String(p_code).replace(/\s/g, '').toUpperCase() !== s.code) fail("Wrong code. Look at the stream for today's code.");
      const other = D.viewers.find(v => v.device === p_device && v.handle !== h);
      if (other) fail('This device already belongs to @' + other.handle + '.');
      const v = viewer(h) || newViewer(p_handle);
      if (v.device && v.device !== p_device) fail('@' + h + ' is linked to another device. Type !unlink in the YouTube chat, then try again.');
      v.device = p_device;
      return { ...mark(s, v, 'code'), card: F.card({ p_handle: h }) };
    },
    vote({ p_handle, p_device, p_choice }) { doVote(who(p_handle, p_device), p_choice); return F.pulse(); },
    redeem({ p_handle, p_device, p_reward }) {
      const v = who(p_handle, p_device), r = D.rewards.find(x => x.id === p_reward);
      if (v.points < r.cost) fail('You need ' + (r.cost - v.points) + ' more Veggie Points for this.');
      D.requests.push({ id: ++id, v: v.id, name: v.name, title: r.title, cost: r.cost, status: 'waiting' });
      add(v, -r.cost, 'redeem', r.title); recount(v); return F.card({ p_handle });
    },
    pick_agent({ p_handle, p_device, p_agent }) { who(p_handle, p_device).agent = p_agent; return F.card({ p_handle }); },
    headhunter({ p_handle, p_device, p_score }) { const v = who(p_handle, p_device), a = D.aim.find(x => x.v === v.id); a ? a.best = Math.max(a.best, p_score) : D.aim.push({ v: v.id, best: p_score }); return aimTop(); },
    admin_giveaway({ p_prize, p_count, p_min_days }) {
      const s = liveS(), won = new Set(D.giveaways.filter(g => g.s === s.id).flatMap(g => g.winners.map(w => w.id)));
      const w = attended(s).map(a => V(a.v)).filter(v => v.days >= (p_min_days || 1) && !won.has(v.id)).sort(() => Math.random() - .5).slice(0, p_count).map(brief);
      if (!w.length) fail('Nobody present can win right now. Try a lower number of streams.');
      D.giveaways.push({ id: ++id, s: s.id, prize: p_prize, winners: w }); return w;
    },
    stream_overlay() { return { ...F.pulse(), code: liveS()?.code }; },
    admin_state() {
      const s = liveS(), here = new Set(attended(s).map(a => a.v));
      return { settings: D.settings, private: D.private, stream: s || null, present: attended(s).map(a => ({ ...brief(V(a.v)), how: a.how, pos: a.pos })),
        missing: s ? D.viewers.filter(v => !here.has(v.id)).map(brief).sort((a, b) => b.streak - a.streak || b.days - a.days).slice(0, 30) : [],
        requests: D.requests.filter(r => r.status === 'waiting'), rewards: [...D.rewards].sort((a, b) => a.cost - b.cost), poll: pollOut() };
    },
    admin_start({ p_title, p_video, p_day }) {
      const day = p_day || ago(0), past = day < ago(0), old = D.streams.find(s => s.day === day);
      if (!past) D.streams.forEach(s => s.live = false);
      if (!old) D.streams.push({ id: ++id, day, title: p_title || 'Live stream', code: code(), live: !past, video: p_video });
      else if (!past) Object.assign(old, { live: true, title: p_title || old.title, code: code(), video: p_video || old.video });
      D.viewers.forEach(recount); return F.admin_state();
    },
    admin_stop() { D.streams.forEach(s => s.live = false); D.polls.forEach(p => p.open = false); return F.admin_state(); },
    admin_code() { liveS().code = code(); return F.admin_state(); },
    admin_video({ p_video }) { liveS().video = p_video; return F.admin_state(); },
    admin_drop_day({ p_stream }) { D.streams = D.streams.filter(s => s.id !== p_stream); D.att = D.att.filter(a => a.s !== p_stream); D.ledger = D.ledger.filter(l => !(l.s === p_stream && ['present', 'early', 'streak'].includes(l.kind))); D.viewers.forEach(recount); },
    admin_mark({ p_stream, p_viewer, p_on }) {
      const v = V(p_viewer);
      if (p_on) mark(D.streams.find(s => s.id === p_stream), v, 'manual');
      else { D.att = D.att.filter(a => !(a.s === p_stream && a.v === p_viewer)); D.ledger = D.ledger.filter(l => !(l.s === p_stream && l.v === p_viewer && ['present', 'early', 'streak'].includes(l.kind))); recount(v); }
    },
    admin_add({ p_handle, p_stream }) { if (norm(p_handle).length < 2) fail('Type a name or handle first.'); const v = viewer(p_handle) || newViewer(p_handle); if (p_stream) mark(D.streams.find(s => s.id === p_stream), v, 'manual'); return v.id; },
    admin_find({ p_q }) { return D.viewers.filter(v => v.handle.includes(norm(p_q))).slice(0, 12).map(brief); },
    admin_remove({ p_viewer }) { D.viewers = D.viewers.filter(v => v.id !== p_viewer); ['att', 'ledger', 'votes', 'requests'].forEach(k => D[k] = D[k].filter(x => x.v !== p_viewer)); },
    admin_unlink({ p_viewer }) { V(p_viewer).device = null; },
    admin_points({ p_viewers, p_amount, p_reason }) { if (!p_amount) fail('Enter a number of points.'); p_viewers.forEach(i => { add(V(i), p_amount, 'gift', p_reason || 'From Veggie', liveS()); recount(V(i)); }); },
    admin_poll({ p_question, p_options, p_kind, p_reward }) { if (!p_question.trim() || p_options.length < 2) fail('Write a question and at least 2 options.'); D.polls.forEach(p => p.open = false); D.polls.push({ id: ++id, kind: p_kind, question: p_question.trim(), options: p_options, reward: p_reward, open: true, answer: null }); },
    admin_poll_lock({ p_open }) { D.polls.at(-1).open = p_open; },
    admin_poll_answer({ p_answer }) { const p = D.polls.at(-1); p.open = false; p.answer = p_answer; const w = D.votes.filter(v => v.p === p.id && v.c === p_answer); w.forEach(x => { add(V(x.v), p.reward, 'predict', 'Right call: ' + p.question); recount(V(x.v)); }); return w.length; },
    admin_reward({ p_id, p_title, p_note, p_cost, p_active }) { if (!p_title.trim() || !(p_cost > 0)) fail('A reward needs a name and a cost.'); const r = { title: p_title.trim(), note: p_note, cost: p_cost, active: p_active }; p_id ? Object.assign(D.rewards.find(x => x.id === p_id), r) : D.rewards.push({ id: ++id, ...r }); },
    admin_request({ p_id, p_ok }) { const r = D.requests.find(x => x.id === p_id); r.status = p_ok ? 'done' : 'refused'; if (!p_ok) { add(V(r.v), r.cost, 'refund', 'Returned: ' + r.title); recount(V(r.v)); } },
    admin_settings({ p_data, p_private }) { Object.assign(D.settings, p_data); Object.assign(D.private, p_private); },
    admin_register({ p_month }) {
      const days = byDay().filter(s => s.day.slice(0, 7) === p_month.slice(0, 7)), ids = days.map(d => d.id);
      return { days, rows: D.viewers.map(v => ({ id: v.id, name: v.name, p: D.att.filter(a => a.v === v.id && ids.includes(a.s)).map(a => a.s) })).filter(r => r.p.length).sort((a, b) => b.p.length - a.p.length || (a.name < b.name ? -1 : 1)) };
    },
    admin_export() { return { viewers: D.viewers, attendance: [] }; },
    admin_chat({ p_events }) { let n = 0; p_events.forEach(e => { const v = viewer(e.name) || newViewer(e.name); if (!mark(liveS(), v, 'chat').already) n++; if (/^[1-6]$/.test(e.text) && D.polls.at(-1)?.open) doVote(v, +e.text); }); return { new: n }; }
  };

  // Sample class
  const names = ['AcePandit', 'NehaPlays', 'rohit_ops', 'SageBhai', 'KabirOnE', 'TanviTaps', 'jettlagged', 'DadiGaming', 'ChaiAndAim', 'imran.exe', 'SpikeDidi', 'LurkerLalit', 'PriyaPeeks', 'WhiffWala', 'EcoRoundEkta', 'SmokeSamosa'];
  names.forEach(newViewer);
  const titles = ['Ranked grind', 'Premier with the squad', 'Customs with viewers', 'Radiant tonight?', 'Night market', 'Mumbai server'];
  for (let n = 21; n >= 1; n--) {
    if (rnd() < .4) continue;
    const s = { id: ++id, day: ago(n), title: titles[Math.floor(rnd() * 6)], code: 'X', live: false };
    D.streams.push(s);
    D.viewers.forEach((v, i) => { if (rnd() < .97 - i * .05) mark(s, v, 'manual'); });
  }
  [[0, 1500], [1, 620], [2, 260], [3, 180], [5, 2900], [7, 60], [4, 40]].forEach(([i, n]) => { add(D.viewers[i], n, 'gift', 'Clutch of the day', null, ago(9) + 'T12:00:00Z'); recount(D.viewers[i]); });
  F.admin_start({ p_title: 'Can I reach Radiant tonight?' });
  [7, 2, 5, 0, 3, 1].forEach(i => mark(liveS(), D.viewers[i], 'chat'));
  D.polls.push({ id: ++id, kind: 'predict', question: 'Will we win this match?', options: ['Easy 13-5', 'Overtime clutch', 'GG go next'], reward: 20, open: true, answer: null });
  [[7, 1], [2, 1], [5, 2], [0, 1], [3, 3]].forEach(([i, c]) => doVote(D.viewers[i], c));

  D.aim = [[2, 34], [0, 31], [5, 27], [3, 22]].map(([i, best]) => ({ v: D.viewers[i].id, best }));

  let waiting = [4, 6, 8, 10, 12, 9, 13];
  const join = () => { const i = waiting.shift(), s = liveS(); if (s && i != null && D.viewers[i]) { mark(s, D.viewers[i], 'chat'); if (D.polls.at(-1)?.open) doVote(D.viewers[i], 1 + i % 3); } };
  return { join, call: async (fn, a) => { await new Promise(r => setTimeout(r, 60)); return F[fn](a) ?? null; } };
})();
