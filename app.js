const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const STAGES = ['Idea', 'Writing', 'Design', 'Review', 'Scheduled', 'Posted'];
const COLORS = ['#d6336c', '#2f6fde', '#d3372c', '#e08a00', '#7a52cc', '#0f9aa7', '#2c9b63', '#8a6d3b', '#66707d', '#b5489e'];
const DEFAULTS = {
  id: 'main', church: '', calendar: 'both',
  channels: ['Instagram', 'Facebook', 'YouTube', 'Email', 'Bulletin', 'Service slides', 'Text message', 'Website'],
  ministries: ['Whole church', 'Worship', 'Youth', 'Children', 'Outreach', 'Small groups'],
  roles: ['Producer', 'Slides', 'Camera', 'Sound', 'Livestream', 'Photos'],
};
// Days from the event, what to make, and which kinds of channel suit it
const PROMO = [
  [-28, 'First notice', ['Bulletin', 'Website']], [-21, 'Save the date', ['Instagram', 'Facebook']],
  [-14, 'Full details and how to sign up', ['Email', 'Bulletin']], [-7, 'One week to go', ['Instagram', 'Facebook', 'Service slides']],
  [-2, 'Reminder with time and place', ['Text message', 'Email']], [-1, 'See you tomorrow', ['Instagram', 'Facebook']],
  [0, 'Photos and video on the day', ['Instagram']], [2, 'Thank you and highlights', ['Facebook', 'Instagram', 'Email']],
];
const VIEWS = ['calendar', 'board', 'sundays', 'requests', 'team'];
const keep = {
  get: k => { try { return localStorage.getItem('planner-' + k) || ''; } catch (e) { return ''; } },
  set: (k, v) => { try { localStorage.setItem('planner-' + k, v); } catch (e) { /* storage blocked */ } },
};
const ui = { view: 'calendar', month: D.today().slice(0, 7), day: D.today(), q: '', chan: keep.get('chan'), who: keep.get('who'), past: false };

const cfg = () => ({ ...DEFAULTS, ...Store.get('settings', 'main') });
const color = ch => COLORS[Math.max(0, cfg().channels.indexOf(ch)) % COLORS.length];
const person = id => Store.get('person', id)?.name || '';
const people = () => Store.all('person').sort((a, b) => a.name.localeCompare(b.name));
const when = r => (r.date || '9999') + (r.time || '99');
const byDate = (a, b) => when(a).localeCompare(when(b));
const clock = t => t ? new Date(`2000-01-01T${t}`).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '';
const isLate = i => i.date && i.date < D.today() && i.stage !== 'Posted';
const plural = (n, one, many) => `${n} ${n === 1 ? one : many || one + 's'}`;
const opts = (list, val, blank) => (blank != null ? `<option value="">${esc(blank)}</option>` : '')
  + list.map(o => Array.isArray(o) ? o : [o, o]).map(([v, t]) => `<option value="${esc(v)}"${v === val ? ' selected' : ''}>${esc(t)}</option>`).join('');
const withPeople = blank => [people().map(p => [p.id, p.name]), blank];

const hit = r => !ui.q || [r.title, r.ministry, r.caption, r.notes, r.place].join(' ').toLowerCase().includes(ui.q.toLowerCase());
const items = () => Store.all('item').filter(i => hit(i) && (!ui.chan || (i.channels || []).includes(ui.chan))
  && (!ui.who || (ui.who === 'none' ? !person(i.owner) : i.owner === ui.who))).sort(byDate);
const events = () => ui.chan || ui.who ? [] : Store.all('event').filter(hit).sort(byDate);

// ---------------------------------------------------------------- views
const itemLine = i => {
  const bits = [i.date ? D.fmt(i.date) : 'No date', clock(i.time), person(i.owner) || 'No owner', i.ministry].filter(Boolean);
  return `<li class="line"><button class="open" data-a="item" data-id="${esc(i.id)}">${esc(i.title)}
    <small class="${isLate(i) ? 'late' : ''}">${esc((isLate(i) ? 'Late: ' : '') + bits.join(', '))}</small>
    <span>${(i.channels || []).map(c => `<span class="tag" style="--c:${color(c)}">${esc(c)}</span>`).join('')}</span></button>
    <select data-c="stage" data-id="${esc(i.id)}" aria-label="Stage of ${esc(i.title)}">${opts(STAGES, i.stage)}</select></li>`;
};
const eventLine = e => `<li class="line"><button class="open" data-a="event" data-id="${esc(e.id)}">${esc(e.title)}
  <small>${esc(['Event', D.fmt(e.date), clock(e.time), e.place].filter(Boolean).join(', '))}</small></button>
  <button data-a="promo" data-id="${esc(e.id)}">Plan posts</button></li>`;

const feastLine = f => {
  const e = Store.all('event').find(x => x.feast === f.name && x.date === f.date);
  return `<li class="line"><span><b>${esc(f.name)}</b><br><small class="quiet">${esc(D.fmt(f.date, { weekday: 'long', month: 'long', day: 'numeric' }))}</small></span>
    ${e ? `<button data-a="event" data-id="${esc(e.id)}">Open event</button>` : f.date >= D.today() ? `<button data-a="feast" data-id="${f.date}" data-name="${esc(f.name)}">Plan it</button>` : ''}</li>`;
};
const views = {
  calendar() {
    const c = cfg(), [y, m] = ui.month.split('-').map(Number), first = D.make(y, m, 1), start = D.add(first, -D.of(first).getDay());
    const rows = Math.ceil((D.diff(D.make(y, m + 1, 1), start)) / 7), today = D.today(), feasts = {};
    [y - 1, y, y + 1].forEach(n => Object.assign(feasts, ChurchDates.feasts(n, c.calendar)));
    const its = items(), evs = events(), on = {};
    its.forEach(i => i.date && (on[i.date] ||= { e: [], i: [] }).i.push(i));
    evs.forEach(e => (on[e.date] ||= { e: [], i: [] }).e.push(e));
    const cells = Array.from({ length: rows * 7 }, (_, n) => {
      const d = D.add(start, n), x = on[d] || { e: [], i: [] }, all = [...x.e.map(r => [r, 1]), ...x.i.map(r => [r, 0])], fs = feasts[d] || [], room = fs.length ? 3 : 4;
      const label = [D.fmt(d, { weekday: 'long', month: 'long', day: 'numeric' }), ...fs, x.e.length && plural(x.e.length, 'event'), x.i.length && plural(x.i.length, 'post')].filter(Boolean).join(', ');
      return `<div class="day${d.slice(0, 7) !== ui.month ? ' out' : ''}${d === today ? ' today' : ''}${d === ui.day ? ' sel' : ''}" data-day="${d}">
        <button class="num" data-a="day" data-id="${d}" aria-label="${esc(label)}">${+d.slice(8)}</button>
        ${fs.map(n => `<span class="feast">${esc(n)}</span>`).join('')}
        ${all.slice(0, all.length > room ? room - 1 : room).map(([r, ev]) => ev
          ? `<button class="chip ev" data-a="event" data-id="${esc(r.id)}">${esc(r.title)}</button>`
          : `<button class="chip${r.stage === 'Posted' ? ' done' : ''}" draggable="true" data-drag="${esc(r.id)}" data-a="item" data-id="${esc(r.id)}" style="--c:${color(r.channels?.[0])}" title="${esc(r.title)}">${esc(r.title)}</button>`).join('')}
        ${all.length > room ? `<span class="more">${all.length - room + 1} more</span>` : ''}
        <span class="dots">${fs.length ? '<i class="feastdot"></i>' : ''}${all.slice(0, 4).map(([r, ev]) => ev ? '<i class="ev"></i>' : `<i style="--c:${color(r.channels?.[0])}"></i>`).join('')}</span></div>`;
    }).join('');
    const x = on[ui.day] || { e: [], i: [] }, wk = D.add(today, 6);
    const week = its.filter(i => i.date >= today && i.date <= wk && i.stage !== 'Posted'), open = week.filter(i => !person(i.owner)).length, late = its.filter(isLate);
    const undated = its.filter(i => !i.date), soon = ui.q || ui.chan || ui.who ? [] : ChurchDates.coming(today, c.calendar, 8);
    const sum = [week.length ? `${plural(week.length, 'post')} due in the next 7 days` : 'Nothing due in the next 7 days', open && `${open} with no owner`, late.length && `${late.length} late`].filter(Boolean).join(', ');
    const fresh = !Store.all('item').length && !Store.all('event').length;
    return `<div class="top"><h2>${esc(D.fmt(first, { month: 'long', year: 'numeric' }))}</h2>
      <div class="step"><button data-a="month" data-id="-1" aria-label="Previous month">‹</button><button data-a="now">Today</button><button data-a="month" data-id="1" aria-label="Next month">›</button>
      <button data-a="copyweek">Copy week</button></div><p>${esc(sum)}</p></div>
      <div class="cal">${Array.from({ length: 7 }, (_, n) => `<b>${D.of(D.add(start, n)).toLocaleDateString(undefined, { weekday: 'short' })}</b>`).join('')}${cells}</div>
      ${fresh ? `<div class="agenda empty"><h3>Start with one event</h3><p>Add something that’s coming up. The planner works back from its date and suggests the posts, emails and reminders to lead up to it.</p>
        <div class="row"><button class="main" data-a="newevent">Add an event</button><button data-a="newitem">Add a single post</button></div></div>` : ''}
      <section class="agenda"><h3>${esc(D.fmt(ui.day, { weekday: 'long', month: 'long', day: 'numeric' }))}</h3>${ChurchDates.shows(c.calendar, 'ethiopian') ? `<p class="quiet">${esc(ChurchDates.geezName(ui.day))} in the Ge’ez calendar</p>` : ''}
      ${(feasts[ui.day] || []).length ? `<ul class="list">${feasts[ui.day].map(n => feastLine({ date: ui.day, name: n })).join('')}</ul>` : ''}
      ${x.e.length + x.i.length ? `<ul class="list">${x.e.map(eventLine).join('')}${x.i.map(itemLine).join('')}</ul>` : feasts[ui.day] ? '' : '<p class="quiet">Nothing planned for this day.</p>'}
      <button class="link" data-a="newitem" data-id="${ui.day}">Add a post on this day</button>
      ${late.length ? `<h3 class="late">Late</h3><ul class="list">${late.map(itemLine).join('')}</ul>` : ''}
      ${undated.length ? `<h3>Ideas with no date yet</h3><ul class="list">${undated.map(itemLine).join('')}</ul>` : ''}
      ${soon.length ? `<h3>Coming up in the church year</h3><ul class="list">${soon.map(feastLine).join('')}</ul>` : ''}</section>`;
  },

  board() {
    const old = D.add(D.today(), -30), its = items().filter(i => i.stage !== 'Posted' || !i.date || i.date >= old);
    return `<div class="top"><h2>Board</h2><p>Drag a card to another stage, or use the button on it. Posted work drops off after 30 days and stays on the calendar.</p></div>
      <div class="board">${STAGES.map((s, n) => {
        const list = its.filter(i => i.stage === s);
        if (s === 'Posted') list.reverse();
        return `<section class="col" data-stage="${s}" aria-label="${s}"><h3>${s}<span class="quiet">${list.length}</span></h3>${list.map(i => `<div class="card" draggable="true" data-drag="${esc(i.id)}">
          <button class="open" data-a="item" data-id="${esc(i.id)}">${esc(i.title)}<small class="${isLate(i) ? 'late' : ''}">${esc([i.date ? D.fmt(i.date) : 'No date', person(i.owner) || 'No owner'].join(', '))}</small></button>
          <div>${(i.channels || []).map(c => `<span class="tag" style="--c:${color(c)}">${esc(c)}</span>`).join('')}</div>
          ${STAGES[n + 1] ? `<button class="next" data-a="next" data-id="${esc(i.id)}">Move to ${STAGES[n + 1].toLowerCase()}</button>` : ''}</div>`).join('')}</section>`;
      }).join('')}</div>`;
  },

  sundays() {
    const today = D.today(), all = Store.all('service').sort(byDate), list = ui.past ? all.filter(s => s.date < today).reverse().slice(0, 26) : all.filter(s => s.date >= today);
    const ppl = people(), roles = cfg().roles;
    return `<div class="top"><h2>${ui.past ? 'Past services' : 'Who’s serving'}</h2><div class="row"><button data-a="past">${ui.past ? 'Show upcoming' : 'Show past'}</button>
      ${ui.past ? '' : '<button data-a="newservice">Add a service</button><button class="main" data-a="sundays4">Add next 4 Sundays</button>'}</div></div>
      ${list.length ? `<div class="services">${list.map((s, n) => {
        const gaps = roles.filter(r => !s.team?.[r]?.who).length, used = Object.values(s.team || {}).map(t => t.who).filter(Boolean);
        return `<article class="service${n === 0 && !ui.past ? ' next' : ''}"><div><h3>${esc(D.fmt(s.date, { weekday: 'long', month: 'long', day: 'numeric' }))}</h3>
          <p>${esc([clock(s.time), s.title].filter(Boolean).join(', ') || 'Service')}</p><p class="quiet">${gaps ? plural(gaps, 'place') + ' to fill' : 'Every place filled'}</p></div>
          ${roles.map(r => {
            const t = s.team?.[r] || {}, double = t.who && used.filter(u => u === t.who).length > 1;
            const other = t.who && all.find(o => o.id !== s.id && o.date === s.date && o.time === s.time && Object.values(o.team || {}).some(v => v.who === t.who));
            return `<div class="slot"><span>${esc(r)}</span><select data-c="slot" data-id="${esc(s.id)}" data-role="${esc(r)}" aria-label="${esc(r)} on ${esc(D.fmt(s.date))}">${opts(ppl.map(p => [p.id, p.name]), t.who, 'Choose')}</select>
              ${t.who ? `<button data-a="reply" data-id="${esc(s.id)}" data-role="${esc(r)}" data-s="${t.reply || 'asked'}" aria-label="${esc(person(t.who))}: ${{ yes: 'confirmed', no: 'can’t make it' }[t.reply] || 'asked'}. Tap to change.">${{ yes: 'Confirmed', no: 'Can’t' }[t.reply] || 'Asked'}</button>` : ''}
              ${double ? '<span class="clash late">Has more than one job in this service</span>' : other ? '<span class="clash late">Also serving elsewhere at this time</span>' : ''}</div>`;
          }).join('')}
          <div>${s.notes ? `<p>${esc(s.notes)}</p>` : ''}<div class="row"><button class="link" data-a="service" data-id="${esc(s.id)}">Edit</button>
          <button class="link" data-a="same" data-id="${esc(s.id)}">Use last team</button><button class="link" data-a="copyteam" data-id="${esc(s.id)}">Copy list</button></div></div></article>`;
      }).join('')}</div>` : `<div class="empty"><h3>${ui.past ? 'No past services yet' : 'No services planned'}</h3><p>${ui.past ? 'Services move here once their date has passed.' : ppl.length ? 'Add the next four Sundays, then choose who is on slides, camera, sound and the rest.' : 'Add your people under Team first, then plan who serves each week.'}</p></div>`}`;
  },

  requests() {
    const all = Store.all('request').sort((a, b) => (b.made || '').localeCompare(a.made || '')), fresh = all.filter(r => r.status === 'new'), rest = all.filter(r => r.status !== 'new').slice(0, 40);
    const line = r => `<li class="line"><button class="open" data-a="request" data-id="${esc(r.id)}">${esc(r.title)}<small>${esc([r.ministry, r.from && 'from ' + r.from, r.date && 'for ' + D.fmt(r.date), r.status !== 'new' && (r.status === 'planned' ? 'Planned' : 'Declined')].filter(Boolean).join(', '))}</small>${r.details ? `<small>${esc(r.details.slice(0, 160))}</small>` : ''}</button>
      ${r.status === 'new' ? `<div class="row"><button class="main" data-a="accept" data-id="${esc(r.id)}">Plan it</button><button data-a="decline" data-id="${esc(r.id)}">Decline</button></div>` : `<button data-a="reopen" data-id="${esc(r.id)}">Reopen</button>`}</li>`;
    return `<div class="top"><h2>Requests</h2><button class="main" data-a="newrequest">Add a request</button><p>When a ministry asks for something to be announced, log it here so it isn’t lost in messages.</p></div>
      ${fresh.length ? `<ul class="list">${fresh.map(line).join('')}</ul>` : '<div class="empty"><h3>No requests waiting</h3><p>“Plan it” turns a request with a date into an event and suggests the posts for it.</p></div>'}
      ${rest.length ? `<section class="agenda"><h3>Dealt with</h3><ul class="list">${rest.map(line).join('')}</ul></section>` : ''}`;
  },

  team() {
    const today = D.today(), c = cfg(), soon = D.add(today, 28);
    return `<div class="top"><h2>Team</h2><button class="main" data-a="newperson">Add a person</button></div>
      ${people().length ? `<ul class="list">${people().map(p => {
        const posts = Store.all('item').filter(i => i.owner === p.id && i.stage !== 'Posted').length;
        const serve = Store.all('service').filter(s => s.date >= today && s.date <= soon && Object.values(s.team || {}).some(t => t.who === p.id)).length;
        return `<li class="line"><button class="open" data-a="person" data-id="${esc(p.id)}">${esc(p.name)}<small>${esc([p.role, p.contact].filter(Boolean).join(', '))}</small></button><span class="quiet">${plural(posts, 'open post')}, serving ${serve === 1 ? 'once' : serve + ' times'} in 4 weeks</span></li>`;
      }).join('')}</ul>` : '<div class="empty"><h3>Nobody here yet</h3><p>Add the people who write, design, film and run Sunday. You can then give them posts and places on the service team.</p></div>'}
      <section class="agenda"><h3>Planner settings</h3><ul class="list">
      <li class="line"><span>${esc(c.church || 'Church name not set')}<br><small class="quiet">${esc([plural(c.channels.length, 'channel'), plural(c.ministries.length, 'ministry', 'ministries'), plural(c.roles.length, 'serving role')].join(', '))}</small></span><button data-a="settings">Edit</button></li>
      <li class="line"><span>Backup file<br><small class="quiet">Everything in the planner, as one file</small></span><span class="row"><button data-a="backup">Download</button><button data-a="restore">Restore</button></span></li>
      ${Store.shared ? `<li class="line"><span>Signed in as ${esc(Store.me?.name)}</span><span class="row">${Store.me?.role === 'admin' ? '<button data-a="code">Show team code</button>' : ''}<button data-a="signout">Sign out</button></span></li>` : ''}</ul></section>`;
  },
};

function render() {
  if (Store.shared && !Store.me) return;
  const c = cfg(), s = ChurchDates.season(D.today(), c.calendar), nx = ChurchDates.coming(D.today(), c.calendar, 1)[0];
  document.documentElement.dataset.season = s.look;
  $('#church').textContent = c.church || 'Content planner';
  const days = nx && D.diff(nx.date, D.today());
  $('#season').textContent = [s.name, nx && (days ? `${nx.name} in ${plural(days, 'day')}` : `${nx.name} is today`)].filter(Boolean).join('. ');
  const n = Store.all('request').filter(r => r.status === 'new').length;
  $('#reqcount').hidden = !n; $('#reqcount').textContent = n; $('#reqcount').setAttribute('aria-label', `${n} waiting`);
  document.querySelectorAll('#nav a').forEach(a => a.hash === '#' + ui.view ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  $('#tools').hidden = !['calendar', 'board'].includes(ui.view);
  if (ui.chan && !c.channels.includes(ui.chan)) ui.chan = '';
  if (ui.who && ui.who !== 'none' && !Store.get('person', ui.who)) ui.who = '';
  $('#fchan').innerHTML = opts(c.channels, ui.chan, 'All channels');
  $('#fwho').innerHTML = opts([['none', 'No owner'], ...people().map(p => [p.id, p.name])], ui.who, 'Everyone');
  // keep the reader's place: focus and the board's sideways scroll
  const f = document.activeElement, at = f?.closest?.('#main') && { a: f.dataset.a, c: f.dataset.c, id: f.dataset.id, role: f.dataset.role }, x = $('.board')?.scrollLeft;
  $('#main').innerHTML = views[ui.view]();
  if (x && $('.board')) $('.board').scrollLeft = x;
  if (at && (at.a || at.c)) [...document.querySelectorAll('#main [data-a],#main [data-c]')].find(e => e.dataset.a === at.a && e.dataset.c === at.c && e.dataset.id === at.id && e.dataset.role === at.role)?.focus({ preventScroll: true });
}

// ---------------------------------------------------------------- dialogs
let toastTimer;
function toast(text, undo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(text)}</span>${undo ? '<button type="button">Undo</button>' : ''}`;
  if (undo) t.querySelector('button').onclick = () => { t.hidden = true; undo(); };
  t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, undo ? 9000 : 5000);
}
function sheet(html) {
  const d = $('#dlg'); d.innerHTML = html;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
// A form from a list of fields. save(values) may return a message to show instead of closing.
function form(title, fields, rec, save, extra = '') {
  const input = f => {
    const v = rec[f.k] ?? '', id = 'f-' + f.k, req = f.req ? ' required' : '';
    if (f.t === 'checks') return `<fieldset><legend>${esc(f.l)}</legend><div class="checks">${f.o.map(o => `<label><input type="checkbox" name="${f.k}" value="${esc(o)}"${(rec[f.k] || []).includes(o) ? ' checked' : ''}>${esc(o)}</label>`).join('')}</div></fieldset>`;
    const el = f.t === 'area' ? `<textarea id="${id}" name="${f.k}"${req} placeholder="${esc(f.p)}">${esc(v)}</textarea>`
      : f.t === 'select' ? `<select id="${id}" name="${f.k}"${req}>${opts(f.o, v, f.b)}</select>`
        : `<input id="${id}" name="${f.k}" type="${f.t || 'text'}" value="${esc(v)}" placeholder="${esc(f.p)}" maxlength="300"${req}>`;
    return `<label${f.half ? ' class="half"' : ''}>${esc(f.l)}${el}</label>`;
  };
  sheet(`<form novalidate><h3>${esc(title)}</h3>${fields.map(input).join('')}<p class="error" role="alert" hidden></p>
    <div class="foot"><button type="button" data-a="close">Cancel</button>${extra}<button class="main">Save</button></div></form>`);
  $('#dlg form').onsubmit = e => {
    e.preventDefault();
    const fd = new FormData(e.target), v = {}, err = e.target.querySelector('.error');
    fields.forEach(f => { v[f.k] = f.t === 'checks' ? fd.getAll(f.k) : (fd.get(f.k) || '').trim(); });
    const miss = fields.find(f => f.req && !v[f.k]);
    const msg = miss ? `${miss.l} is needed.` : save(v);
    if (msg) { err.textContent = msg; err.hidden = false; if (miss) $('#f-' + miss.k).focus(); } else if (msg !== false) $('#dlg').close();
  };
}
const removeBtn = (kind, id) => id ? `<button type="button" class="warn" data-a="remove" data-kind="${kind}" data-id="${esc(id)}">Delete</button>` : '';

function editItem(rec) {
  const c = cfg(), isNew = !rec.id, kept = (list, v) => v && !list.includes(v) ? [...list, v] : list;
  form(isNew ? 'New post' : 'Edit post', [
    { k: 'title', l: 'What is it?', req: 1, p: 'Christmas Eve service times' },
    { k: 'channels', l: 'Where does it go?', t: 'checks', o: [...new Set([...c.channels, ...(rec.channels || [])])] },
    { k: 'date', l: 'Goes out on', t: 'date', half: 1 }, { k: 'time', l: 'At', t: 'time', half: 1 },
    { k: 'owner', l: 'Owner', t: 'select', o: withPeople()[0], b: 'No owner yet', half: 1 }, { k: 'stage', l: 'Stage', t: 'select', o: STAGES, half: 1 },
    { k: 'ministry', l: 'For', t: 'select', o: kept(c.ministries, rec.ministry), b: 'Not set' },
    { k: 'caption', l: 'Wording', t: 'area', p: 'The caption, announcement or email text' },
    { k: 'link', l: 'Link to the artwork or video', t: 'url', p: 'https://' }, { k: 'notes', l: 'Notes for the team', t: 'area' },
    ...(isNew ? [{ k: 'repeat', l: 'Repeat', t: 'select', o: [['1', 'Just once'], ['4', 'Every week for 4 weeks'], ['8', 'Every week for 8 weeks'], ['12', 'Every week for 12 weeks']] }] : []),
  ], { stage: 'Idea', ...rec }, v => {
    const n = +v.repeat || 1; delete v.repeat;
    if (v.link && !/^https?:\/\//i.test(v.link)) return 'The link should start with https://';
    if (n > 1 && !v.date) return 'Choose a date for the first one so it can repeat.';
    const made = Array.from({ length: n }, (_, w) => ({ ...rec, ...v, id: w || isNew ? Store.newId() : rec.id, date: v.date && D.add(v.date, w * 7) }));
    Store.put('item', made);
    if (isNew && v.date) { ui.month = v.date.slice(0, 7); ui.day = v.date; render(); }
    if (isNew) toast(n > 1 ? `Added ${n} weekly posts` : 'Post added', () => Store.del('item', made.map(i => i.id)));
  }, isNew ? '' : removeBtn('item', rec.id)
    + (rec.caption ? `<button type="button" data-a="copycap" data-id="${esc(rec.id)}">Copy wording</button>` : '')
    + (/^https?:\/\//i.test(rec.link || '') ? `<button type="button" data-a="openlink" data-id="${esc(rec.id)}">Open artwork</button>` : ''));
}
function editEvent(rec, after) {
  const c = cfg(), isNew = !rec.id;
  form(isNew ? 'New event' : 'Edit event', [
    { k: 'title', l: 'Event', req: 1, p: 'Christmas Eve candlelight service' }, { k: 'date', l: 'Date', t: 'date', req: 1, half: 1 }, { k: 'time', l: 'Time', t: 'time', half: 1 },
    { k: 'place', l: 'Place' }, { k: 'ministry', l: 'Ministry', t: 'select', o: rec.ministry && !c.ministries.includes(rec.ministry) ? [...c.ministries, rec.ministry] : c.ministries, b: 'Not set' }, { k: 'notes', l: 'Details', t: 'area' },
  ], rec, v => {
    const e = { ...rec, ...v, id: rec.id || Store.newId() }, moved = !isNew && rec.date !== v.date ? D.diff(v.date, rec.date) : 0;
    Store.put('event', e); after?.();
    const linked = moved ? Store.all('item').filter(i => i.event === e.id && i.date && i.stage !== 'Posted') : [];
    if (linked.length) {
      Store.put('item', linked.map(i => ({ ...i, date: D.add(i.date, moved) })));
      toast(`Event moved, and ${plural(linked.length, 'post')} with it`, () => { Store.put('event', rec); Store.put('item', linked); });
    }
    ui.month = e.date.slice(0, 7); ui.day = e.date;
    if (isNew) { promo(e); return false; }
    render();
  }, isNew ? '' : removeBtn('event', rec.id));
}
function promo(e) {
  const c = cfg(), today = D.today(), have = new Set(Store.all('item').filter(i => i.event === e.id).map(i => i.step));
  const plan = PROMO.map(([off, what, ch], n) => ({ n, off, what, date: D.add(e.date, off), ch: ch.filter(x => c.channels.includes(x)) })).filter(p => p.date >= today && !have.has(p.what));
  const gap = o => o === 0 ? 'on the day' : `${plural(Math.abs(o), 'day')} ${o < 0 ? 'before' : 'after'}`;
  sheet(`<form><h3>Posts for ${esc(e.title)}</h3><p class="quiet">${plan.length ? 'Untick anything you don’t need. Each one becomes a post you can edit.' : 'Every suggested post for this event is already planned, or its date has passed.'}</p>
    <div class="plan">${plan.map(p => `<label><input type="checkbox" name="p" value="${p.n}" checked><span>${esc(p.what)}<small>${esc(`${D.fmt(p.date)}, ${gap(p.off)}${p.ch.length ? ': ' + p.ch.join(', ') : ''}`)}</small></span></label>`).join('')}</div>
    ${plan.length ? `<label for="promo-owner">Who will look after these?<select id="promo-owner" name="owner">${opts(withPeople()[0], '', 'Decide later')}</select></label>` : ''}
    <div class="foot"><button type="button" data-a="close">${plan.length ? 'Not now' : 'Close'}</button>${plan.length ? '<button class="main">Add these posts</button>' : ''}</div></form>`);
  $('#dlg form').onsubmit = ev => {
    ev.preventDefault();
    const fd = new FormData(ev.target), pick = new Set(fd.getAll('p').map(Number));
    const made = plan.filter(p => pick.has(p.n)).map(p => ({ id: Store.newId(), title: `${p.what}: ${e.title}`, step: p.what, event: e.id, date: p.date, time: '', channels: p.ch, stage: 'Idea', owner: fd.get('owner') || '', ministry: e.ministry || '', caption: '', notes: '', link: '' }));
    $('#dlg').close();
    if (made.length) { Store.put('item', made); toast(`${plural(made.length, 'post')} added`, () => Store.del('item', made.map(i => i.id))); }
  };
}
const editService = rec => form(rec.id ? 'Edit service' : 'New service', [
  { k: 'date', l: 'Date', t: 'date', req: 1, half: 1 }, { k: 'time', l: 'Starts at', t: 'time', half: 1 }, { k: 'title', l: 'Title or theme', p: 'Third Sunday of Advent' }, { k: 'notes', l: 'Notes for the team', t: 'area', p: 'Arrival time, songs, video cues' },
], rec, v => { Store.put('service', { team: {}, ...rec, ...v, id: rec.id || Store.newId() }); }, removeBtn('service', rec.id));
const editRequest = rec => form(rec.id ? 'Edit request' : 'New request', [
  { k: 'title', l: 'What needs announcing?', req: 1 }, { k: 'ministry', l: 'Ministry', t: 'select', o: cfg().ministries, b: 'Not set', half: 1 }, { k: 'date', l: 'Event date', t: 'date', half: 1 },
  { k: 'from', l: 'Asked by', p: 'Name and how to reach them' }, { k: 'details', l: 'Details', t: 'area', p: 'Time, place, who it’s for, how to sign up' },
], rec, v => { Store.put('request', { status: 'new', made: new Date().toISOString(), ...rec, ...v, id: rec.id || Store.newId() }); }, removeBtn('request', rec.id));
const editPerson = rec => form(rec.id ? 'Edit person' : 'New person', [
  { k: 'name', l: 'Name', req: 1 }, { k: 'role', l: 'What they do', p: 'Design, camera, social media' }, { k: 'contact', l: 'Phone or email', p: 'Seen by everyone who uses this planner' },
], rec, v => { Store.put('person', { ...rec, ...v, id: rec.id || Store.newId() }); }, removeBtn('person', rec.id));
function editSettings() {
  const c = cfg(), lists = ['channels', 'ministries', 'roles'], lines = v => [...new Set(v.split('\n').map(s => s.trim()).filter(Boolean))].slice(0, 40);
  form('Planner settings', [{ k: 'church', l: 'Church name' }, { k: 'calendar', l: 'Church calendar', t: 'select', o: [['both', 'Both calendars'], ['ethiopian', 'Ethiopian and Eritrean Orthodox'], ['western', 'Western (Catholic and Protestant)'], ['none', 'Don’t show church dates']] },
    { k: 'channels', l: 'Channels, one per line', t: 'area', req: 1 }, { k: 'ministries', l: 'Ministries, one per line', t: 'area' }, { k: 'roles', l: 'Serving roles, one per line', t: 'area' }],
  { ...c, ...Object.fromEntries(lists.map(k => [k, c[k].join('\n')])) }, v => { lists.forEach(k => { v[k] = lines(v[k]); }); Store.put('settings', { ...c, ...v, id: 'main' }); });
}

// ---------------------------------------------------------------- actions
async function copy(text, said) {
  try { await navigator.clipboard.writeText(text); toast(said); } catch (e) { sheet(`<form><h3>Copy this</h3><textarea rows="10" readonly aria-label="Text to copy">${esc(text)}</textarea><div class="foot"><button type="button" class="main" data-a="close">Done</button></div></form>`); $('#dlg textarea').select(); }
}
function setItem(id, change, said) {
  const old = Store.get('item', id);
  if (!old || Object.keys(change).every(k => old[k] === change[k])) return;
  Store.put('item', { ...old, ...change }); toast(said, () => Store.put('item', old));
}
function setSlot(id, role, t) { const s = Store.get('service', id); Store.put('service', { ...s, team: { ...s.team, [role]: t } }); }
function download(name, text) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function restore() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    try {
      const d = JSON.parse(await inp.files[0].text());
      if (d.app !== 'church-content-planner') throw 0;
      let n = 0;
      for (const k of KINDS) {
        const recs = Object.values(d.data?.[k] || {}).filter(r => r && typeof r.id === 'string' && r.id.length <= 64);
        if (recs.length && await Store.put(k, recs)) n += recs.length;
      }
      toast(`Restored ${plural(n, 'record')}`);
    } catch (e) { toast('That file isn’t a planner backup.'); }
  };
  inp.click();
}

const act = {
  close() { $('#dlg').close(); },
  item: id => Store.get('item', id) && editItem(Store.get('item', id)), event: id => Store.get('event', id) && editEvent(Store.get('event', id)),
  service: id => editService(Store.get('service', id)), request: id => editRequest(Store.get('request', id)), person: id => editPerson(Store.get('person', id)),
  newitem: id => editItem({ date: id || '', channels: ui.chan ? [ui.chan] : [], owner: ui.who && ui.who !== 'none' ? ui.who : '' }),
  newevent: () => editEvent({}), newservice: () => editService({}), newrequest: () => editRequest({}), newperson: () => editPerson({}),
  feast: (id, el) => editEvent({ title: el.dataset.name, date: id, feast: el.dataset.name }),
  promo: id => promo(Store.get('event', id)), settings: editSettings,
  day(id) { ui.day = id; ui.month = id.slice(0, 7); render(); },
  month(n) { const [y, m] = ui.month.split('-').map(Number); const d = D.make(y, m + +n, 1); ui.month = d.slice(0, 7); ui.day = D.today().startsWith(ui.month) ? D.today() : d; render(); },
  now() { ui.day = D.today(); ui.month = ui.day.slice(0, 7); render(); },
  next(id) { const s = STAGES[STAGES.indexOf(Store.get('item', id).stage) + 1]; setItem(id, { stage: s }, `Moved to ${s.toLowerCase()}`); },
  past() { ui.past = !ui.past; render(); },
  async remove(id, el) {
    const kind = el.dataset.kind, old = Store.get(kind, id); $('#dlg').close();
    if (await Store.del(kind, id)) toast(`Deleted ${old.title || old.name || 'service'}`, () => Store.put(kind, old));
  },
  sundays4() {
    let d = D.today(); while (D.of(d).getDay()) d = D.add(d, 1);
    const have = new Set(Store.all('service').map(s => s.date)), time = Store.all('service').sort(byDate).filter(s => !D.of(s.date).getDay()).pop()?.time || '', made = [];
    for (; made.length < 4; d = D.add(d, 7)) if (!have.has(d)) made.push({ id: Store.newId(), date: d, time, title: ChurchDates.feasts(+d.slice(0, 4), cfg().calendar)[d]?.join(', ') || '', team: {}, notes: '' });
    Store.put('service', made); toast('Added 4 Sundays', () => Store.del('service', made.map(s => s.id)));
  },
  same(id) {
    const s = Store.get('service', id), last = Store.all('service').sort(byDate).filter(o => when(o) < when(s) && Object.values(o.team || {}).some(t => t.who)).pop();
    if (!last) return toast('There’s no earlier service with a team to copy.');
    Store.put('service', { ...s, team: Object.fromEntries(Object.entries(last.team).map(([r, t]) => [r, { who: t.who, reply: 'asked' }])) });
    toast(`Copied the team from ${D.fmt(last.date)}`, () => Store.put('service', s));
  },
  reply(id, el) { const r = el.dataset.role, t = Store.get('service', id).team[r]; setSlot(id, r, { ...t, reply: { yes: 'no', no: 'asked' }[t.reply] || 'yes' }); },
  copyteam(id) {
    const s = Store.get('service', id);
    copy([`${D.fmt(s.date, { weekday: 'long', month: 'long', day: 'numeric' })}${s.time ? ', ' + clock(s.time) : ''}${s.title ? '\n' + s.title : ''}`, ...cfg().roles.map(r => `${r}: ${person(s.team?.[r]?.who) || 'needed'}`), ...(s.notes ? [s.notes] : [])].join('\n'), 'Serving list copied');
  },
  copyweek() {
    const a = D.today(), b = D.add(a, 6), x = [...Store.all('event').map(e => ({ ...e, ev: 1 })), ...items()].filter(r => r.date >= a && r.date <= b).sort(byDate);
    if (!x.length) return toast('Nothing is planned for the next 7 days.');
    copy(`Next 7 days\n${x.map(r => `${D.fmt(r.date)}${r.time ? ' ' + clock(r.time) : ''}: ${r.title}${r.ev ? ' (event)' : ` (${[(r.channels || []).join(', '), person(r.owner) || 'no owner', r.stage].filter(Boolean).join('; ')})`}`).join('\n')}`, 'Next 7 days copied');
  },
  copycap: id => copy(Store.get('item', id).caption, 'Wording copied'),
  openlink: id => window.open(Store.get('item', id).link, '_blank', 'noopener'),
  accept(id) {
    const r = Store.get('request', id), done = () => Store.put('request', { ...r, status: 'planned' }), notes = [r.details, r.from && `Asked by ${r.from}`].filter(Boolean).join('\n');
    if (r.date) editEvent({ title: r.title, date: r.date, ministry: r.ministry, notes }, done);
    else { const i = { id: Store.newId(), title: r.title, ministry: r.ministry || '', notes, stage: 'Idea', channels: [], date: '', time: '', owner: '', caption: '', link: '' }; Store.put('item', i); done(); toast('Added to the board as an idea', () => { Store.del('item', i.id); Store.put('request', r); }); }
  },
  decline(id) { const r = Store.get('request', id); Store.put('request', { ...r, status: 'declined' }); toast('Request declined', () => Store.put('request', r)); },
  reopen(id) { Store.put('request', { ...Store.get('request', id), status: 'new' }); },
  backup() { download(`planner-backup-${D.today()}.json`, JSON.stringify({ app: 'church-content-planner', data: Store.data }, null, 1)); },
  restore,
  async code() { const { data, error } = await Store.sb.rpc('planner_team_code'); if (error || !data) toast('The team code can’t be shown right now.'); else copy(data, `Team code ${data} copied`); },
  async signout() { await Store.sb.auth.signOut(); location.reload(); },
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) return act[b.dataset.a](b.dataset.id, b);
  if (e.target === $('#dlg') && !$('#dlg form')) return $('#dlg').close();
  const d = e.target.closest('.day');
  if (d) act.day(d.dataset.day);
});
document.addEventListener('change', e => {
  const { c, id, role } = e.target.dataset, v = e.target.value;
  if (c === 'stage') setItem(id, { stage: v }, `Moved to ${v.toLowerCase()}`);
  if (c === 'slot') setSlot(id, role, v ? { who: v, reply: 'asked' } : {});
});
$('#fchan').onchange = e => { ui.chan = e.target.value; keep.set('chan', ui.chan); render(); };
$('#fwho').onchange = e => { ui.who = e.target.value; keep.set('who', ui.who); render(); };
$('#q').oninput = e => { ui.q = e.target.value.trim(); render(); };
$('#add').onclick = () => sheet(`<div class="menu"><h3>Add</h3>${[['newevent', 'Event', 'Suggests the posts that lead up to it'], ['newitem', 'Post', 'One post, email, slide or announcement'], ['newservice', 'Service', 'Plan who is serving'], ['newrequest', 'Request', 'Something a ministry wants announced']].map(([a, t, s]) => `<button data-a="${a}">${t}<small>${s}</small></button>`).join('')}<button data-a="close">Cancel</button></div>`);

// drag a post to another day or stage
let drag = null;
const target = e => drag && e.target.closest?.('.day,.col');
const clear = () => document.querySelectorAll('.over').forEach(x => x.classList.remove('over'));
document.addEventListener('dragstart', e => { drag = e.target.closest?.('[data-drag]')?.dataset.drag || null; if (drag) { e.dataTransfer.setData('text/plain', drag); e.dataTransfer.effectAllowed = 'move'; } });
document.addEventListener('dragover', e => { const t = target(e); clear(); if (t) { e.preventDefault(); t.classList.add('over'); } });
document.addEventListener('drop', e => {
  const t = target(e); clear(); if (!t) return; e.preventDefault();
  if (t.dataset.day) setItem(drag, { date: t.dataset.day }, `Moved to ${D.fmt(t.dataset.day)}`);
  else setItem(drag, { stage: t.dataset.stage }, `Moved to ${t.dataset.stage.toLowerCase()}`);
  drag = null;
});
document.addEventListener('dragend', () => { drag = null; clear(); });

// ---------------------------------------------------------------- start
function route() { const v = location.hash.slice(1); ui.view = VIEWS.includes(v) ? v : 'calendar'; render(); scrollTo(0, 0); }
const notice = t => { $('#notice').textContent = t; $('#notice').hidden = !t; };
Store.onchange = render; Store.onstatus = t => toast(t);

function gate(mode, note = '') {
  $('#add').hidden = $('#nav').hidden = true; $('#tools').hidden = true;
  const join = mode === 'join', fresh = mode === 'new';
  $('#main').innerHTML = `<form class="gate" novalidate><h2>${join ? 'Join the team' : fresh ? 'Create your account' : 'Sign in'}</h2>
    ${join || fresh ? '<label>Your name<input id="g-name" name="name" autocomplete="name" required></label><label>Team code<input id="g-code" name="code" autocomplete="off" autocapitalize="none" required></label>' : ''}
    ${join ? '' : `<label>Email<input id="g-email" name="email" type="email" autocomplete="email" required></label><label>Password<input id="g-pass" name="pass" type="password" minlength="8" autocomplete="${fresh ? 'new-password' : 'current-password'}" required></label>`}
    <p class="error" role="alert"${note ? '' : ' hidden'}>${esc(note)}</p><button class="main">${join ? 'Join' : fresh ? 'Create account' : 'Sign in'}</button>
    ${join ? '<button type="button" class="link" data-a="signout">Use another account</button>' : `<button type="button" class="link" id="g-swap">${fresh ? 'I already have an account' : 'I’m new and have a team code'}</button>`}</form>`;
  if ($('#g-swap')) $('#g-swap').onclick = () => gate(fresh ? 'in' : 'new');
  $('.gate').onsubmit = async e => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target)), b = e.target.querySelector('.main'), say = t => { const p = e.target.querySelector('.error'); p.textContent = t; p.hidden = false; b.disabled = false; };
    if (Object.values(v).some(x => !x.trim())) return say('Please fill in every box.');
    if (fresh && v.pass.length < 8) return say('Use at least 8 characters for the password.');
    b.disabled = true;
    try {
      if (!join) {
        const a = Store.sb.auth, r = fresh ? await a.signUp({ email: v.email.trim(), password: v.pass }) : await a.signInWithPassword({ email: v.email.trim(), password: v.pass });
        if (r.error) return say(r.error.message);
        if (!r.data.session) return say('Check your email to confirm the account, then sign in.');
      }
      if (join || fresh) {
        const { error } = await Store.sb.rpc('planner_join', { team_code: v.code, display_name: v.name });
        if (error) return join ? say('That team code didn’t work. Ask your team lead for the current one.') : gate('join', 'Your account is ready, but that team code didn’t work. Check it and try again.');
      }
      enter();
    } catch (x) { say('Couldn’t reach the planner. Check your connection and try again.'); }
  };
}
async function enter() {
  if (!await Store.membership()) return gate('join');
  $('#add').hidden = $('#nav').hidden = false;
  await Store.pull(); Store.listen(); route();
}
async function start() {
  window.addEventListener('hashchange', route);
  if (!Store.shared) {
    Store.loadLocal(); notice('Trial mode: what you add is saved in this browser only and isn’t shared with your team yet.');
    return route();
  }
  try { (await Store.connect()) ? await enter() : gate('in'); } catch (e) {
    $('#main').innerHTML = '<div class="empty"><h3>Can’t reach the planner</h3><p>Check your connection, then try again.</p><button class="main" id="again">Try again</button></div>';
    $('#again').onclick = () => location.reload();
  }
}
start();
