// Church calendar: works out feast days and the season for any year.
// Dates are plain "YYYY-MM-DD" strings throughout the app.
const D = {
  str: d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
  of: s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); },
  make: (y, m, d) => D.str(new Date(y, m - 1, d, 12)),
  add: (s, n) => { const d = D.of(s); d.setDate(d.getDate() + n); return D.str(d); },
  today: () => D.str(new Date()),
  diff: (a, b) => Math.round((D.of(a) - D.of(b)) / 864e5),
  fmt: (s, o) => D.of(s).toLocaleDateString(undefined, o || { weekday: 'short', month: 'short', day: 'numeric' }),
};

const ChurchDates = {
  westernEaster(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = b >> 2, e = b % 4,
      g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30,
      i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7,
      m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
    return D.make(y, Math.floor(n / 31), (n % 31) + 1);
  },
  orthodoxEaster(y) { // Julian date moved to the civil calendar; the 13 day gap holds until 2099
    const d = (19 * (y % 19) + 15) % 30, e = (2 * (y % 4) + 4 * (y % 7) - d + 34) % 7, n = d + e + 114;
    return D.add(D.make(y, Math.floor(n / 31), (n % 31) + 1), 13);
  },
  feasts(y, cal) {
    const f = {}, leap = n => new Date(n, 1, 29).getMonth() === 1;
    if (cal === 'western') {
      const e = this.westernEaster(y), xmas = D.make(y, 12, 25), adv = this.advent(y);
      Object.assign(f, {
        [D.make(y, 1, 6)]: 'Epiphany', [D.add(e, -46)]: 'Ash Wednesday', [D.add(e, -7)]: 'Palm Sunday',
        [D.add(e, -3)]: 'Maundy Thursday', [D.add(e, -2)]: 'Good Friday', [e]: 'Easter Sunday',
        [D.add(e, 39)]: 'Ascension Day', [D.add(e, 49)]: 'Pentecost', [adv]: 'First Sunday of Advent',
        [D.make(y, 12, 24)]: 'Christmas Eve', [xmas]: 'Christmas Day',
      });
    } else if (cal === 'ethiopian') {
      const e = this.orthodoxEaster(y), late = leap(y + 1) ? 1 : 0;
      Object.assign(f, {
        [D.make(y, 1, 7)]: 'Genna / Lidet', [D.make(y, 1, leap(y) ? 20 : 19)]: 'Timkat',
        [D.add(e, -55)]: 'Great Lent begins', [D.add(e, -7)]: 'Hosanna', [D.add(e, -2)]: 'Siklet (Good Friday)',
        [e]: 'Fasika / Tensae', [D.add(e, 39)]: 'Ascension', [D.add(e, 49)]: 'Pentecost',
        [D.make(y, 9, 11 + late)]: 'New Year', [D.make(y, 9, 27 + late)]: 'Meskel',
      });
    }
    return f;
  },
  advent(y) { const x = D.of(D.make(y, 12, 25)); return D.add(D.str(x), -(x.getDay() || 7) - 21); },
  // look = which set of colours the header uses
  season(s, cal) {
    const y = +s.slice(0, 4);
    if (cal === 'ethiopian') {
      const e = this.orthodoxEaster(y);
      if (s >= D.add(e, -55) && s < e) return { name: 'Great Lent', look: 'lent' };
      if (s >= e && s < D.add(e, 49)) return { name: 'Season of the Resurrection', look: 'joy' };
      if (s === D.add(e, 49)) return { name: 'Pentecost', look: 'fire' };
      return { name: '', look: 'ordinary' };
    }
    if (cal !== 'western') return { name: '', look: 'advent' };
    const e = this.westernEaster(y);
    if (s >= D.make(y, 12, 25) || s < D.make(y, 1, 6)) return { name: 'Christmas season', look: 'joy' };
    if (s >= this.advent(y)) return { name: 'Advent', look: 'advent' };
    if (s >= D.add(e, -46) && s < e) return { name: 'Lent', look: 'lent' };
    if (s >= e && s < D.add(e, 49)) return { name: 'Easter season', look: 'joy' };
    if (s === D.add(e, 49)) return { name: 'Pentecost', look: 'fire' };
    return { name: 'Ordinary Time', look: 'ordinary' };
  },
  next(s, cal) {
    const y = +s.slice(0, 4), all = { ...this.feasts(y, cal), ...this.feasts(y + 1, cal) };
    const k = Object.keys(all).filter(d => d >= s).sort()[0];
    return k && { date: k, name: all[k] };
  },
};
if (typeof module !== 'undefined') module.exports = { D, ChurchDates };
