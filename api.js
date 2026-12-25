// Talks to the database. Same calls in demo mode (demo.js) and live mode (Supabase).
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem('hazri.' + k)); } catch { return this.mem[k] ?? null; } },
  set(k, v) { this.mem[k] = v; try { v == null ? localStorage.removeItem('hazri.' + k) : localStorage.setItem('hazri.' + k, JSON.stringify(v)); } catch {} },
  mem: {}
};

const api = {
  live: !!(HAZRI.url && HAZRI.key),
  base: HAZRI.url.replace(/\/+$/, ''),

  async call(fn, args = {}) {
    if (!this.live) return structuredClone(await demo.call(fn, args));
    const headers = { apikey: HAZRI.key, 'Content-Type': 'application/json' };
    if (fn.startsWith('admin_')) headers.Authorization = 'Bearer ' + await this.token();
    return this.send('/rest/v1/rpc/' + fn, headers, args);
  },
  async send(path, headers, body) {
    let res;
    try { res = await fetch(this.base + path, { method: 'POST', headers, body: JSON.stringify(body) }); }
    catch { throw new Error('No connection. Check your internet and try again.'); }
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch {}
    if (!res.ok) {
      if (res.status === 401) store.set('session', null);
      throw new Error(data?.message || data?.msg || data?.error_description || 'Something went wrong. Please try again.');
    }
    return data;
  },

  signedIn() { return !this.live || !!store.get('session'); },
  async signIn(email, password) { this.keep(await this.auth('password', { email, password })); },
  signOut() { store.set('session', null); },
  auth(type, body) { return this.send('/auth/v1/token?grant_type=' + type, { apikey: HAZRI.key, 'Content-Type': 'application/json' }, body); },
  keep(t) { store.set('session', { access: t.access_token, refresh: t.refresh_token, until: Date.now() + (t.expires_in - 90) * 1000 }); },
  async token() {
    const s = store.get('session');
    if (!s) throw new Error('Please sign in again.');
    if (Date.now() < s.until) return s.access;
    this.renewing ??= this.auth('refresh_token', { refresh_token: s.refresh }).then(t => this.keep(t)).finally(() => { this.renewing = null; });
    await this.renewing;
    return store.get('session').access;
  }
};
