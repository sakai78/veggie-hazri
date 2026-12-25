// Headhunter challenge: 20 seconds of tapping heads. Veggie is a teammate, hitting him costs points.
const game = {
  best: store.get('aim') || 0, score: 0,
  menu(html) { $('#field').innerHTML = `<div class="menu-in">${html}</div>`; $('#field').classList.remove('play'); },
  ready() { this.menu(`<h3>${this.best ? 'Your best: ' + this.best : 'Warm up before the match'}</h3><button type="button" class="btn" data-do="play">Start</button>`); },
  start() {
    const f = $('#field'); f.innerHTML = '<div class="hud"><span id="gs">0</span><span id="gt">20</span></div>'; f.classList.add('play');
    this.score = 0; this.end = performance.now() + 20000; this.on = true;
    const spawn = () => {
      if (!this.on) return;
      const left = (this.end - performance.now()) / 1000;
      if (left <= 0 || !f.isConnected) return this.stop();
      const mate = Math.random() < .16, a = mate ? AGENTS[0] : AGENTS[1 + Math.floor(Math.random() * 5)], t = document.createElement('button');
      t.type = 'button'; t.className = 'tgt'; t.dataset.mate = mate ? 1 : ''; t.setAttribute('aria-label', mate ? 'Veggie, teammate' : 'Enemy ' + a.name);
      t.style.left = 12 + Math.random() * 76 + '%'; t.style.top = 28 + Math.random() * 56 + '%'; t.innerHTML = agentSvg(a.id);
      f.append(t); setTimeout(() => t.remove(), 700 + left * 28);
      setTimeout(spawn, 330 + left * 12);
    };
    const clock = setInterval(() => { const s = Math.max(0, Math.ceil((this.end - performance.now()) / 1000)); if (!this.on || !$('#gt')) return clearInterval(clock); $('#gt').textContent = s; }, 200);
    spawn();
  },
  hit(e) {
    const t = e.target.closest('.tgt'); if (!t || !this.on) return;
    e.preventDefault();
    const bad = !!t.dataset.mate, p = document.createElement('span');
    this.score = Math.max(0, this.score + (bad ? -3 : 1)); $('#gs').textContent = this.score;
    p.className = 'pop' + (bad ? ' bad' : ''); p.textContent = bad ? 'Bhai, teammate! -3' : ['Headshot', 'One tap', 'Khatam', 'Clean'][Math.floor(Math.random() * 4)];
    p.style.left = t.style.left; p.style.top = t.style.top; t.replaceWith(p); setTimeout(() => p.remove(), 600);
    if (bad) navigator.vibrate?.(80);
  },
  async stop() {
    this.on = false;
    const s = this.score, record = s > this.best;
    if (record) { this.best = s; store.set('aim', s); }
    this.menu(`<div class="big">${s}</div><h3>${record ? 'New best!' : s >= 30 ? 'Radiant aim' : s >= 20 ? 'Solid entry' : s >= 10 ? 'Warm-up done' : 'Sensitivity check karo'}</h3><button type="button" class="btn" data-do="play">Again</button>${S.card ? '' : '<p class="dim">Lock in once on stream to get on the board.</p>'}`);
    if (S.card && s > 0) try { S.home.aim = await api.call('headhunter', { p_handle: S.me.handle, p_device: S.me.device, p_score: Math.min(90, s) }); renderAim(); } catch (e) { toast(e.message, true); }
  }
};
document.addEventListener('pointerdown', e => game.hit(e));
document.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') game.hit(e); });
