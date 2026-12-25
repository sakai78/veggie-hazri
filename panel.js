// Streamer panel: start the register, mark people, run polls, handle rewards and settings.
const panel = {
  tab: 'today', A: null, month: null, reg: null, timer: 0, found: [],

  async open() {
    if (!api.signedIn()) {
      paint('#panel', `<div class="wrap" style="max-width:460px"><h2>Streamer panel</h2><form class="box" data-form="signin" style="margin-top:16px">
        <label>Email<input id="email" name="email" type="email" required autocomplete="username"></label>
        <label>Password<input id="pass" name="pass" type="password" required autocomplete="current-password"></label><button class="btn">Sign in</button></form></div>`);
      return;
    }
    if (!$('#tabs')) paint('#panel', `<div class="wrap"><div class="head" style="margin:0"><h2>Streamer panel</h2><a class="link" href="#today">Back to site</a></div>
      <div class="tabs" id="tabs" role="tablist">${[['today', 'Today'], ['register', 'Register'], ['rewards', 'Rewards'], ['settings', 'Settings']].map(([k, n]) => `<button type="button" role="tab" data-do="tab" data-tab="${k}">${n}</button>`).join('')}</div><div id="tab"></div></div>`);
    clearInterval(this.timer);
    this.timer = setInterval(() => { if (!document.hidden && this.A?.stream) this.refresh().catch(() => {}); }, api.live ? 15000 : 5000);
    try { this.A = await api.call('admin_state'); this.show(); }
    catch (e) { toast(e.message, true); if (!api.signedIn()) { painted['#panel'] = ''; this.open(); } }
  },
  close() { clearInterval(this.timer); },
  async refresh() { this.A = await api.call('admin_state'); this.lists(); },
  async set(fn, args) { const r = await api.call(fn, args); if (r?.settings) { this.A = r; this.show(); } else await this.refresh(); return r; },

  show() {
    document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === this.tab));
    ['#live', '#here', '#gone', '#pollbox', '#asks', '#shop', '#found', '#chatline', '#grid'].forEach(k => delete painted[k]);
    delete painted['#tab']; paint('#tab', this[this.tab + 'Html']()); this.lists();
    if (this.tab === 'register') this.loadRegister().catch(e => toast(e.message, true));
  },

  // ── Today ──
  todayHtml() {
    const s = this.A.stream;
    if (!s) return `<div class="cols"><form class="now-box" data-form="start"><h3>Start today's hazri</h3>
        <label>Stream title<input id="title" name="title" placeholder="Can I reach Radiant tonight?" maxlength="80" required></label>
        <label>YouTube live link (optional)<input id="video" name="video" placeholder="https://youtube.com/live/..." inputmode="url"></label>
        <button class="btn">Start</button></form>
      <div class="box"><h3>Reward requests</h3><ul class="list" id="asks"></ul></div></div>`;
    return `<div class="cols"><div class="box">
        <div class="now-box" id="live"></div>
        <div class="box"><h3>YouTube chat</h3><p id="chatline" class="dim"></p>
          ${this.A.private.yt_key || !api.live ? `<form class="inline" data-form="chat"><label>Live link<input id="video" name="video" value="${esc(s.video ? 'https://youtube.com/live/' + s.video : '')}" placeholder="https://youtube.com/live/..."></label><button class="btn small" id="chatbtn">${chat.on ? 'Stop' : 'Read chat'}</button></form>`
            : `<button type="button" class="btn plain small" data-do="tab" data-tab="settings">Add your YouTube API key</button>`}</div>
        <form class="box" data-form="giveaway"><h3>Giveaway</h3><label>Prize<input id="prize" name="prize" placeholder="1000 VP" maxlength="60" required></label>
          <div class="fields"><label>Winners<input id="gwin" name="count" type="number" min="1" max="20" value="1" required></label><label>Came to at least<select id="gmin" name="min"><option value="1">1 stream</option><option value="3">3 streams</option><option value="5">5 streams</option><option value="10">10 streams</option></select></label></div>
          <button class="btn">Draw winners</button><p class="dim">Picks at random from everyone present today. Nobody wins twice in one stream.</p></form>
        <div class="box"><h3>Poll or prediction</h3><div id="pollbox"></div></div>
        <div class="box"><h3>Reward requests</h3><ul class="list" id="asks"></ul></div></div>
      <div class="box">
        <form class="inline" data-form="add"><label>Mark someone present<input id="addname" name="handle" placeholder="@handle" autocapitalize="off" autocomplete="off" spellcheck="false"></label><button class="btn">Present</button></form>
        <div class="box"><div class="head" style="margin:0"><h3 id="hereN"></h3></div>
          <form class="inline" data-form="giveall"><label>Points for everyone present<input id="all" name="n" type="number" min="1" max="1000" value="5"></label><button class="btn go">Give all</button></form>
          <ul class="list scroller" id="here"></ul></div>
        <div class="box"><h3>Regulars still absent</h3><ul class="list scroller" id="gone"></ul></div></div></div>`;
  },
  lists() {
    const A = this.A, has = s => !!$(s);
    if (has('#live') && A.stream) paint('#live', `<div>Today's code</div><div class="big">${esc(A.stream.code)}</div><div>${esc(A.stream.title)}, ${dayName(A.stream.day)}</div>
      <div class="acts"><button type="button" class="btn plain small" data-do="newcode">New code</button><button type="button" class="btn plain small" data-do="overlaylink">Copy OBS overlay link</button><button type="button" class="btn small" data-do="stop">End stream</button></div>`);
    if (has('#chatline')) { paint('#chatline', esc(chat.on || chat.status !== 'Off' ? chat.status : A.settings.auto === 'everyone' ? 'Anyone who chats is marked present by itself.' : 'Anyone who types !present is marked present by itself.')); if (has('#chatbtn')) $('#chatbtn').textContent = chat.on ? 'Stop' : 'Read chat'; }
    if (has('#here')) {
      $('#hereN').textContent = num(A.present.length) + ' present';
      paint('#here', A.present.map(v => `<li>${face(v.agent)}<div><b>${esc(v.name)}</b><small>${num(v.points)} pts, streak ${num(v.streak)}</small></div>
        <div class="acts"><button type="button" class="btn go small" data-do="give" data-id="${v.id}" aria-label="Give ${esc(v.name)} 10 points">+10</button><button type="button" class="btn plain small" data-do="unmark" data-id="${v.id}" aria-label="Remove ${esc(v.name)} from today">Undo</button></div></li>`).join('') || '<li class="wide">Nobody yet. Show the code on stream.</li>');
      paint('#gone', A.missing.map(v => `<li>${face(v.agent)}<div><b>${esc(v.name)}</b><small>${v.streak > 1 ? 'Streak of ' + num(v.streak) + ' at risk' : some(v.days, 'stream') + ' so far'}</small></div>
        <button type="button" class="btn small" data-do="mark" data-id="${v.id}" aria-label="Mark ${esc(v.name)} present">P</button></li>`).join('') || '<li class="wide">Everyone is here.</li>');
    }
    if (has('#asks')) paint('#asks', A.requests.map(r => `<li class="wide"><div><b>${esc(r.title)}</b><small>${esc(r.name)}, ${num(r.cost)} pts</small></div>
      <div class="acts"><button type="button" class="btn go small" data-do="ask" data-ok="1" data-id="${r.id}">Done</button><button type="button" class="btn plain small" data-do="ask" data-id="${r.id}">Return points</button></div></li>`).join('') || '<li class="wide">No requests waiting.</li>');
    if (has('#pollbox')) this.pollBox();
    if (has('#shop')) paint('#shop', A.rewards.map(r => `<li class="wide"><div><b>${esc(r.title)}${r.active ? '' : ' (hidden)'}</b><small>${num(r.cost)} pts. ${esc(r.note)}</small></div><button type="button" class="btn plain small" data-do="editreward" data-id="${r.id}">Edit</button></li>`).join('') || '<li class="wide">No rewards yet.</li>');
  },
  pollBox() {
    const p = this.A.poll, running = p && !p.answer && (p.open || p.kind === 'predict');
    if (!running) return paint('#pollbox', `<form class="box" data-form="poll">
      <div class="acts">${[['Jeetenge?', 'Haan, Nahi'], ['Rank up tonight?', 'Haan, Nahi'], ['Kitne kills?', '0 to 15, 16 to 25, 26 plus'], ['Next agent?', 'Sova, Raze, Clove, Iso, Deadlock']].map(([q, o]) => `<button type="button" class="btn plain small" data-do="fill" data-q="${q}" data-o="${o}">${q}</button>`).join('')}</div>
      <label>Question<input id="q" name="q" placeholder="Jeetenge?" maxlength="120" required></label>
      <label>Options, separated by commas<input id="opts" name="opts" placeholder="Haan, Nahi" maxlength="200" required></label>
      <div class="inline"><label>Points for the right answer<input id="rew" name="reward" type="number" min="0" max="1000" value="20"></label><button class="btn">Start</button></div>
      <p class="dim">Set points to 0 for a simple poll with no right answer.</p></form>`);
    const total = p.counts.reduce((a, b) => a + b, 0);
    paint('#pollbox', `<div class="box"><b>${esc(p.question)}</b><div class="opts" style="grid-template-columns:1fr">${p.options.map((o, i) => { const w = total ? Math.round(p.counts[i] / total * 100) : 0;
        return `<button type="button" class="opt" style="--w:${w}%" ${p.kind === 'predict' && !p.open ? `data-do="answer" data-c="${i + 1}"` : 'disabled'}><span>${i + 1}. ${esc(o)}</span><span>${num(p.counts[i])}</span></button>`; }).join('')}</div>
      ${p.open ? `<button type="button" class="btn small" data-do="lock">${p.kind === 'predict' ? 'Close voting' : 'End poll'}</button>` : `<p>Tap the right answer to pay ${num(p.reward)} points each.</p><button type="button" class="link" data-do="unlock">Open voting again</button>`}</div>`);
  },

  // ── Register ──
  registerHtml() {
    const now = new Date(); this.month ??= now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0');
    return `<div class="box"><div class="fields"><label>Month<input id="month" type="month" value="${this.month}"></label>
        <button type="button" class="btn plain" data-do="csv">Download as CSV</button></div>
      <p class="dim">Tap a box to mark someone present or take it back. Points update by themselves.</p>
      <div class="scroll" id="grid"></div>
      <form class="fields" data-form="pastday"><label>Add a day you missed<input id="pastday" name="day" type="date" required></label><label>Stream<input id="pasttitle" name="title" placeholder="Ranked grind"></label><button class="btn plain">Add day</button></form></div>`;
  },
  async loadRegister() {
    this.reg = await api.call('admin_register', { p_month: this.month + '-01' });
    const { days, rows } = this.reg;
    if (!$('#grid')) return;
    paint('#grid', !days.length ? '<p class="empty">No streams in this month.</p>' : `<table><thead><tr><th class="name">Viewer</th>${days.map(d => `<th title="${esc(d.title)}">${dayName(d.day, { day: 'numeric' })}<br>${dayName(d.day, { weekday: 'short' })}</th>`).join('')}<th>Total</th></tr></thead><tbody>
      ${rows.map(r => `<tr><td class="name">${esc(r.name)}</td>${days.map(d => { const p = r.p.includes(d.id); return `<td><button type="button" class="${p ? 'p' : ''}" data-do="cell" data-s="${d.id}" data-v="${r.id}" aria-pressed="${p}" aria-label="${esc(r.name)}, ${dayName(d.day)}">${p ? 'P' : '·'}</button></td>`; }).join('')}<td>${r.p.length}</td></tr>`).join('')}
      <tr><td class="name">Delete day</td>${days.map(d => `<td>${d.live ? '' : `<button type="button" data-do="dropday" data-s="${d.id}" aria-label="Delete ${dayName(d.day)}" style="color:var(--dim)">×</button>`}</td>`).join('')}<td></td></tr></tbody></table>`);
  },

  // ── Rewards ──
  rewardsHtml() {
    return `<div class="cols"><div class="box"><h3>Sabzi Mandi</h3><ul class="list" id="shop"></ul></div>
      <form class="box" data-form="reward"><h3 id="rwhead">Add a reward</h3><input type="hidden" name="id"><label>Name<input id="rwt" name="title" maxlength="60" required></label><label>Short note<input id="rwn" name="note" maxlength="120"></label>
        <div class="fields"><label>Cost in points<input id="rwc" name="cost" type="number" min="1" required></label><label>Show on site<select id="rwa" name="active"><option value="1">Yes</option><option value="">No</option></select></label></div><button class="btn">Save reward</button></form></div>`;
  },

  // ── Settings ──
  settingsHtml() {
    const s = this.A.settings, k = this.A.private;
    return `<div class="cols"><form class="box" data-form="settings"><h3>Points</h3><div class="fields">
        ${[['present', 'For being present'], ['early', 'First blood extra'], ['early_count', 'How many get first blood'], ['streak_every', 'Streams in a row for an ACE'], ['streak_bonus', 'ACE bonus']].map(([n, l]) => `<label>${l}<input id="s_${n}" name="${n}" type="number" min="0" max="10000" value="${esc(s[n])}" required></label>`).join('')}</div>
        <label>Who gets marked from YouTube chat<select id="s_auto" name="auto"><option value="everyone" ${s.auto === 'everyone' ? 'selected' : ''}>Everyone who sends a message</option><option value="command" ${s.auto === 'command' ? 'selected' : ''}>Only people who type !present</option></select></label>
        <button class="btn">Save</button></form>
      <div class="box"><form class="box" data-form="key"><h3>YouTube API key</h3><ol class="steps"><li>Open console.cloud.google.com and create a project.</li><li>Enable "YouTube Data API v3".</li><li>Under Credentials, create an API key and limit it to this website and that API.</li><li>Paste it here. Only you can see it.</li></ol>
          <label>Key<input id="ytkey" name="key" autocomplete="off" spellcheck="false" value="${esc(k.yt_key || '')}"></label><button class="btn">Save key</button></form>
        <form class="inline" data-form="find"><label>Fix a viewer<input id="find" name="q" placeholder="Search a handle" autocapitalize="off" spellcheck="false" required></label><button class="btn plain">Search</button></form><ul class="list" id="found"></ul>
        <div class="acts"><button type="button" class="btn plain small" data-do="backup">Download full backup</button>${api.live ? '<button type="button" class="link" data-do="signout">Sign out</button>' : ''}</div></div></div>`;
  },
  renderFound() {
    paint('#found', this.found.map(v => `<li class="wide"><div><b>${esc(v.name)}</b><small>${num(v.points)} pts, ${some(v.days, 'stream')}${v.linked ? ', device linked' : ''}</small></div></li>
      <li class="wide"><form class="inline" data-form="fixpoints" data-id="${v.id}"><label>Add or remove points<input name="n" id="fx${v.id}" type="number" placeholder="50 or -50" required></label><button class="btn go small">Save</button></form>
        <div class="acts">${v.linked ? `<button type="button" class="btn plain small" data-do="unlink" data-id="${v.id}">Unlink</button>` : ''}<button type="button" class="btn small" data-do="remove" data-id="${v.id}">Delete</button></div></li>`).join('') || '<li class="wide">No viewer with that handle.</li>');
  },

  save(name, text, type) {
    if (!api.live) return toast('Downloads work on the real site, not in this demo.');
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  async chatStart(video) {
    if (!api.live) {                            // demo: pretend chat
      chat.on = true; chat.status = 'Demo: sample viewers are joining'; clearInterval(chat.timer);
      chat.timer = setInterval(() => { demo.join(); this.refresh().catch(() => {}); }, 2500); return;
    }
    const id = videoId(video);
    if (!id) throw new Error('Paste the link of your live stream.');
    if (id !== this.A.stream.video) this.A = await api.call('admin_video', { p_video: id });
    chat.start(this.A.private.yt_key, id, this.A.stream.id, async (stream, events) => { const r = await api.call('admin_chat', { p_stream: stream, p_events: events }); if (r.new) await this.refresh(); }, () => this.A && this.lists());
  }
};

// Buttons and forms of the panel join the ones in app.js.
addEventListener('DOMContentLoaded', () => {
  const P = panel, sid = () => P.A.stream.id, id = el => +el.dataset.id;
  Object.assign(actions, {
    tab: el => { P.tab = el.dataset.tab; P.show(); },
    newcode: () => P.set('admin_code'),
    stop: async el => { if (sure(el, 'Tap again to end')) { chat.stop(); await P.set('admin_stop'); toast('GG! Attendance is saved.'); } },
    mark: el => P.set('admin_mark', { p_stream: sid(), p_viewer: id(el), p_on: true }),
    unmark: el => P.set('admin_mark', { p_stream: sid(), p_viewer: id(el), p_on: false }),
    give: el => P.set('admin_points', { p_viewers: [id(el)], p_amount: 10, p_reason: 'From Veggie' }),
    ask: el => P.set('admin_request', { p_id: id(el), p_ok: !!el.dataset.ok }),
    lock: () => P.set('admin_poll_lock', { p_open: false }),
    unlock: () => P.set('admin_poll_lock', { p_open: true }),
    answer: async el => { if (sure(el, 'Tap again to confirm')) { const n = await P.set('admin_poll_answer', { p_answer: +el.dataset.c }); toast(some(n, 'viewer') + ' called it right.'); } },
    overlaylink: async () => {
      const link = location.href.split('#')[0] + '#overlay-' + P.A.private.overlay_key;
      try { await navigator.clipboard.writeText(link); toast('Copied. Add it in OBS as a Browser source, 500 by 500.'); } catch { toast(link); }
    },
    fill: el => { $('#q').value = el.dataset.q; $('#opts').value = el.dataset.o; $('#rew').value = el.dataset.q === 'Next agent?' ? 0 : 20; },
    cell: async el => { await api.call('admin_mark', { p_stream: +el.dataset.s, p_viewer: +el.dataset.v, p_on: !el.classList.contains('p') }); await P.loadRegister(); },
    dropday: async el => { if (sure(el, 'Sure?')) { await api.call('admin_drop_day', { p_stream: +el.dataset.s }); await P.loadRegister(); toast('Day deleted, points adjusted.'); } },
    csv: () => { const { days, rows } = P.reg, q = s => '"' + String(s).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""') + '"'; P.save('hazri-' + P.month + '.csv', '\ufeff' + [['Viewer', ...days.map(d => d.day), 'Total'].map(q), ...rows.map(r => [q(r.name), ...days.map(d => r.p.includes(d.id) ? 'P' : 'A'), r.p.length])].map(r => r.join(',')).join('\n'), 'text/csv'); },
    backup: async () => P.save('veggie-hazri-backup.json', JSON.stringify(await api.call('admin_export'), null, 1), 'application/json'),
    editreward: el => { const r = P.A.rewards.find(x => x.id === id(el)), f = $('[data-form=reward]'); $('#rwhead').textContent = 'Edit reward'; f.elements.id.value = r.id; f.elements.title.value = r.title; f.elements.note.value = r.note; f.elements.cost.value = r.cost; f.elements.active.value = r.active ? '1' : ''; f.elements.title.focus(); },
    unlink: async el => { await api.call('admin_unlink', { p_viewer: id(el) }); P.found = P.found.map(v => v.id === id(el) ? { ...v, linked: false } : v); P.renderFound(); toast('Unlinked. They can check in from a new device.'); },
    remove: async el => { if (sure(el, 'Tap again to delete')) { await api.call('admin_remove', { p_viewer: id(el) }); P.found = P.found.filter(v => v.id !== id(el)); P.renderFound(); await P.refresh(); } },
    signout: () => { api.signOut(); chat.stop(); P.A = null; delete painted['#panel']; P.open(); }
  });
  const val = (f, n) => f.elements[n].value.trim();
  Object.assign(forms, {
    signin: async f => { await api.signIn(val(f, 'email'), f.elements.pass.value); delete painted['#panel']; await P.open(); },
    start: async f => { const v = val(f, 'video'); await P.set('admin_start', { p_title: val(f, 'title'), p_video: videoId(v) }); if (v && P.A.private.yt_key) await P.chatStart(v); },
    chat: async f => { if (chat.on) { clearInterval(chat.timer); chat.stop(); } else await P.chatStart(val(f, 'video')); P.lists(); },
    add: async f => { const n = val(f, 'handle'); await P.set('admin_add', { p_handle: n, p_stream: sid() }); f.reset(); toast(n + ' is present.'); },
    giveall: async f => { if (!P.A.present.length) throw new Error('Nobody is present yet.'); const n = +val(f, 'n'); await P.set('admin_points', { p_viewers: P.A.present.map(v => v.id), p_amount: n, p_reason: 'Squad bonus' }); toast(`+${n} for ${some(P.A.present.length, 'viewer')}.`); },
    giveaway: async f => {
      const pool = P.A.present, prize = val(f, 'prize'), w = await api.call('admin_giveaway', { p_prize: prize, p_count: +val(f, 'count'), p_min_days: +val(f, 'min') });
      reveal({ prize, winners: w }, pool);
    },
    poll: async f => { const r = +val(f, 'reward'); await P.set('admin_poll', { p_question: val(f, 'q'), p_options: val(f, 'opts').split(',').map(s => s.trim()).filter(Boolean).slice(0, 6), p_kind: r > 0 ? 'predict' : 'poll', p_reward: r }); },
    pastday: async f => { await api.call('admin_start', { p_title: val(f, 'title'), p_video: null, p_day: val(f, 'day') }); P.month = val(f, 'day').slice(0, 7); P.show(); },
    reward: async f => { await P.set('admin_reward', { p_id: +val(f, 'id') || null, p_title: val(f, 'title'), p_note: val(f, 'note'), p_cost: +val(f, 'cost'), p_active: !!f.elements.active.value }); f.reset(); f.elements.id.value = ''; $('#rwhead').textContent = 'Add a reward'; toast('Reward saved.'); },
    settings: async f => { const d = { auto: f.elements.auto.value }; ['present', 'early', 'early_count', 'streak_every', 'streak_bonus'].forEach(n => d[n] = +val(f, n)); await P.set('admin_settings', { p_data: d, p_private: {} }); toast('Saved. New rules apply from now on.'); },
    key: async f => { await P.set('admin_settings', { p_data: {}, p_private: { yt_key: val(f, 'key') } }); toast('Key saved.'); },
    find: async f => { P.found = await api.call('admin_find', { p_q: val(f, 'q') }); P.renderFound(); },
    fixpoints: async f => { const v = +f.dataset.id; await api.call('admin_points', { p_viewers: [v], p_amount: +val(f, 'n'), p_reason: 'Adjusted by Veggie' }); P.found = P.found.map(x => x.id === v ? { ...x, points: x.points + +val(f, 'n') } : x); P.renderFound(); await P.refresh(); toast('Points updated.'); }
  });
  document.addEventListener('change', e => { if (e.target.id === 'month' && e.target.value) { P.month = e.target.value; P.loadRegister().catch(x => toast(x.message, true)); } });
});
