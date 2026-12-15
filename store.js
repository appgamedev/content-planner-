// Where the planner keeps its data.
// With a database in config.js: shared, live, and behind sign-in.
// Without one: this browser only.
const KINDS = ['item', 'event', 'service', 'request', 'person', 'settings'];

const Store = {
  data: Object.fromEntries(KINDS.map(k => [k, {}])),
  shared: !!(window.PLANNER && PLANNER.supabaseUrl && PLANNER.supabaseKey),
  sb: null, me: null, channel: null, onchange() {}, onstatus() {},
  all(kind) { return Object.values(this.data[kind]); },
  get(kind, id) { return this.data[kind][id]; },
  newId: () => crypto.randomUUID(),

  // ---- saving: show the change at once, put it back if the save fails
  async put(kind, recs) {
    recs = [].concat(recs);
    const before = recs.map(r => [r.id, this.data[kind][r.id]]);
    recs.forEach(r => { this.data[kind][r.id] = r; });
    this.onchange();
    try {
      if (!this.shared) this.saveLocal();
      else {
        const { error } = await this.sb.from('planner_records')
          .upsert(recs.map(({ id, ...data }) => ({ kind, id, data })));
        if (error) throw error;
      }
      return true;
    } catch (e) { this.back(kind, before); return false; }
  },
  async del(kind, ids) {
    ids = [].concat(ids);
    const before = ids.map(id => [id, this.data[kind][id]]);
    ids.forEach(id => { delete this.data[kind][id]; });
    this.onchange();
    try {
      if (!this.shared) this.saveLocal();
      else {
        const { error } = await this.sb.from('planner_records').delete().eq('kind', kind).in('id', ids);
        if (error) throw error;
      }
      return true;
    } catch (e) { this.back(kind, before); return false; }
  },
  back(kind, before) {
    before.forEach(([id, r]) => { if (r) this.data[kind][id] = r; else delete this.data[kind][id]; });
    this.onchange();
    this.onstatus('That change was not saved. Check your connection and try again.');
  },

  // ---- this browser only
  saveLocal() { localStorage.setItem('planner', JSON.stringify(this.data)); },
  loadLocal() {
    try {
      const d = JSON.parse(localStorage.getItem('planner') || '{}');
      KINDS.forEach(k => { this.data[k] = d[k] || {}; });
    } catch (e) { /* first visit, or storage blocked */ }
  },

  // ---- shared database
  async connect() {
    await new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'vendor/supabase.js'; s.onload = ok; s.onerror = no; document.head.append(s);
    });
    this.sb = supabase.createClient(PLANNER.supabaseUrl, PLANNER.supabaseKey);
    const { data } = await this.sb.auth.getSession();
    return data.session;
  },
  async membership() {
    const { data: { user } } = await this.sb.auth.getUser();
    if (!user) return null;
    const { data, error } = await this.sb.from('planner_members').select('user_id,name,role').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    return this.me = data;
  },
  async pull() {
    const fresh = Object.fromEntries(KINDS.map(k => [k, {}]));
    for (let from = 0; ; from += 1000) {
      const { data, error } = await this.sb.from('planner_records').select('kind,id,data')
        .order('kind').order('id').range(from, from + 999);
      if (error) throw error;
      data.forEach(r => { if (fresh[r.kind]) fresh[r.kind][r.id] = { ...r.data, id: r.id }; });
      if (data.length < 1000) break;
    }
    this.data = fresh;
    this.onchange();
  },
  listen() {
    let dropped = false;
    this.channel = this.sb.channel('planner')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'planner_records' }, p => {
        const r = p.eventType === 'DELETE' ? p.old : p.new;
        if (!this.data[r.kind]) return;
        if (p.eventType === 'DELETE') delete this.data[r.kind][r.id];
        else this.data[r.kind][r.id] = { ...r.data, id: r.id };
        this.onchange();
      })
      .subscribe(s => {
        if (s === 'SUBSCRIBED' && dropped) { dropped = false; this.pull().catch(() => {}); }
        if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') dropped = true;
      });
    // a phone that slept may have missed changes
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.pull().catch(() => {}); });
  },
};
