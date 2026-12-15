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
  // ---- Ethiopian and Eritrean (Ge'ez) calendar: 12 months of 30 days, then Pagume
  MONTHS: ['Meskerem', 'Tikimt', 'Hidar', 'Tahsas', 'Tir', 'Yekatit', 'Megabit', 'Miyazia', 'Ginbot', 'Sene', 'Hamle', 'Nehase', 'Pagume'],
  // New Year falls on 11 September, or the 12th before a Gregorian leap year (true until 2099)
  newYear: y => D.make(y, 9, new Date(y + 1, 1, 29).getMonth() === 1 ? 12 : 11),
  geezIn(y, month, day) { // the civil date of this month and day inside civil year y
    const at = n => D.add(this.newYear(n), month * 30 + day - 1);
    return at(y).startsWith(String(y)) ? at(y) : at(y - 1);
  },
  geezName(s) {
    let y = +s.slice(0, 4); if (s < this.newYear(y)) y--;
    const n = D.diff(s, this.newYear(y));
    return `${this.MONTHS[Math.floor(n / 30)]} ${n % 30 + 1}, ${y - 7}`;
  },
  // [month from 0, day, name]
  GEEZ: [
    [0, 1, 'New Year (Enkutatash, Kidus Yohannes)'], [0, 16, 'Meskel Eve (Demera)'], [0, 17, 'Meskel, Finding of the True Cross'], [0, 21, 'Gishen Mariam'],
    [1, 5, 'Abune Gebre Menfes Kidus'], [1, 14, 'Abune Aregawi'],
    [2, 6, 'Debre Kuskuam'], [2, 12, 'St. Michael (Hidar Mikael)'], [2, 15, 'Fast of the Prophets begins (Tsome Nebiyat)'], [2, 21, 'Hidar Tsion Mariam'],
    [3, 3, 'Ba’eta Mariam'], [3, 19, 'St. Gabriel (Tahsas Gebriel)'],
    [4, 10, 'Timket Eve (Ketera)'], [4, 11, 'Timket, Epiphany (Orthodox)'], [4, 12, 'Cana of Galilee and St. Michael'], [4, 21, 'Astereyo Mariam'],
    [5, 16, 'Kidane Mehret'], [8, 1, 'Lideta Mariam'], [9, 12, 'St. Michael (Sene Mikael)'],
    [10, 5, 'St. Peter and St. Paul'], [10, 19, 'St. Gabriel (Hamle Gebriel)'],
    [11, 1, 'Filseta fast begins'], [11, 13, 'Debre Tabor, Transfiguration (Buhe)'], [11, 16, 'Filseta, Assumption of St. Mary'],
  ],
  // [days from Easter, name]
  FROM_FASIKA: [
    [-69, 'Fast of Nineveh begins (Tsome Nenewe)'], [-55, 'Great Lent begins (Abiy Tsom)'], [-28, 'Debre Zeit'], [-7, 'Hosanna, Palm Sunday (Orthodox)'],
    [-3, 'Holy Thursday (Orthodox)'], [-2, 'Siklet, Good Friday (Orthodox)'], [0, 'Fasika / Tinsae, Easter (Orthodox)'], [24, 'Rikbe Kahnat'],
    [39, 'Erget, Ascension (Orthodox)'], [49, 'Paraclete, Pentecost (Orthodox)'], [50, 'Fast of the Apostles begins (Tsome Hawaryat)'],
  ],
  FROM_EASTER: [[-46, 'Ash Wednesday'], [-7, 'Palm Sunday'], [-3, 'Maundy Thursday'], [-2, 'Good Friday'], [0, 'Easter Sunday'], [39, 'Ascension Day'], [49, 'Pentecost']],
  shows: (cal, which) => cal === which || cal === 'both',
  // every feast in civil year y, as { date: [names] }
  feasts(y, cal) {
    const f = {}, put = (d, n) => (f[d] ||= []).push(n);
    if (this.shows(cal, 'western')) {
      const e = this.westernEaster(y);
      this.FROM_EASTER.forEach(([n, name]) => put(D.add(e, n), name));
      [[1, 6, 'Epiphany'], [12, 24, 'Christmas Eve'], [12, 25, 'Christmas Day']].forEach(([m, d, name]) => put(D.make(y, m, d), name));
      put(this.advent(y), 'First Sunday of Advent');
    }
    if (this.shows(cal, 'ethiopian')) {
      const e = this.orthodoxEaster(y);
      this.FROM_FASIKA.forEach(([n, name]) => put(D.add(e, n), name));
      this.GEEZ.forEach(([m, d, name]) => put(this.geezIn(y, m, d), name));
      // Tahsas 29, kept on the 28th after a Ge'ez leap year, so always 7 January
      put(D.make(y, 1, 6), 'Lidet Eve'); put(D.make(y, 1, 7), 'Lidet / Genna, Christmas (Orthodox)');
    }
    return f;
  },
  advent(y) { const x = D.of(D.make(y, 12, 25)); return D.add(D.str(x), -(x.getDay() || 7) - 21); },
  // look = which set of colours the header uses
  season(s, cal) {
    if (cal === 'both') {
      const w = this.season(s, 'western'), g = this.season(s, 'ethiopian');
      return { name: [...new Set([w.name, g.name])].filter(Boolean).join(' and '), look: w.look };
    }
    const y = +s.slice(0, 4), within = (a, b) => s >= a && s < b;
    if (cal === 'ethiopian') {
      const e = this.orthodoxEaster(y), g = (m, d) => this.geezIn(y, m, d);
      if (within(D.add(e, -55), e)) return { name: 'Great Lent', look: 'lent' };
      if (within(e, D.add(e, 49))) return { name: 'Season of the Resurrection', look: 'joy' };
      if (s === D.add(e, 49)) return { name: 'Pentecost', look: 'fire' };
      if (within(D.add(e, 50), g(10, 5))) return { name: 'Fast of the Apostles', look: 'ordinary' };
      if (within(g(11, 1), g(11, 16))) return { name: 'Filseta fast', look: 'lent' };
      if (s >= g(2, 15) || s < D.make(y, 1, 7)) return { name: 'Fast of the Prophets', look: 'advent' };
      if (s <= g(4, 12)) return { name: 'Lidet to Timket', look: 'joy' };
      return { name: '', look: 'ordinary' };
    }
    if (cal !== 'western') return { name: '', look: 'advent' };
    const e = this.westernEaster(y);
    if (s >= D.make(y, 12, 25) || s < D.make(y, 1, 6)) return { name: 'Christmas season', look: 'joy' };
    if (s >= this.advent(y)) return { name: 'Advent', look: 'advent' };
    if (within(D.add(e, -46), e)) return { name: 'Lent', look: 'lent' };
    if (within(e, D.add(e, 49))) return { name: 'Easter season', look: 'joy' };
    if (s === D.add(e, 49)) return { name: 'Pentecost', look: 'fire' };
    return { name: 'Ordinary Time', look: 'ordinary' };
  },
  coming(s, cal, n) {
    const y = +s.slice(0, 4), all = { ...this.feasts(y, cal), ...this.feasts(y + 1, cal) };
    return Object.keys(all).filter(d => d >= s).sort().flatMap(d => all[d].map(name => ({ date: d, name }))).slice(0, n);
  },
};
if (typeof module !== 'undefined') module.exports = { D, ChurchDates };
