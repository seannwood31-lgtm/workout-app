// Builds public/readings/YYYY-MM.json: the Catholic Church's readings for each day at Mass in the United States.
// Which passages belong to a day comes from github.com/cpbjr/catholic-readings-api (MIT), which takes them from the US
// bishops' site. The bishops' own wording (New American Bible) is under copyright, so the text is the World English Bible,
// Catholic edition, which is in the public domain: github.com/jogomu/webc has eBible.org's files.
// Run: node scripts/readings.mjs <catholic-readings-api folder> <webc folder> 2026-12 2027-12
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CODES = {
  Genesis: 'GEN', Exodus: 'EXO', Leviticus: 'LEV', Numbers: 'NUM', Deuteronomy: 'DEU', Joshua: 'JOS', Judges: 'JDG', Ruth: 'RUT', '1 Samuel': '1SA', '2 Samuel': '2SA', '1 Kings': '1KI', '2 Kings': '2KI',
  '1 Chronicles': '1CH', '2 Chronicles': '2CH', Ezra: 'EZR', Nehemiah: 'NEH', Tobit: 'TOB', Judith: 'JDT', Esther: 'ESG', '1 Maccabees': '1MA', '2 Maccabees': '2MA', Job: 'JOB', Psalm: 'PSA', Proverbs: 'PRO',
  Ecclesiastes: 'ECC', 'Song of Songs': 'SNG', Wisdom: 'WIS', Sirach: 'SIR', Isaiah: 'ISA', Jeremiah: 'JER', Lamentations: 'LAM', Baruch: 'BAR', Ezekiel: 'EZK', Daniel: 'DAG', Hosea: 'HOS', Joel: 'JOL',
  Amos: 'AMO', Obadiah: 'OBA', Jonah: 'JON', Micah: 'MIC', Nahum: 'NAM', Habakkuk: 'HAB', Zephaniah: 'ZEP', Haggai: 'HAG', Zechariah: 'ZEC', Malachi: 'MAL', Matthew: 'MAT', Mark: 'MRK', Luke: 'LUK', John: 'JHN',
  Acts: 'ACT', Romans: 'ROM', '1 Corinthians': '1CO', '2 Corinthians': '2CO', Galatians: 'GAL', Ephesians: 'EPH', Philippians: 'PHP', Colossians: 'COL', '1 Thessalonians': '1TH', '2 Thessalonians': '2TH',
  '1 Timothy': '1TI', '2 Timothy': '2TI', Titus: 'TIT', Philemon: 'PHM', Hebrews: 'HEB', James: 'JAS', '1 Peter': '1PE', '2 Peter': '2PE', '1 John': '1JN', '2 John': '2JN', '3 John': '3JN', Jude: 'JUD', Revelation: 'REV',
};
/** The book, its verses by "chapter:verse", in order. A break before a verse or line is kept as \n or \n\n. */
export function readBook(usfm) {
  const verses = new Map();
  let c = 0, v = '', gap = '';
  const clean = (s) => s.replace(/\\(f|x)\s.*?\\\1\*/g, '').replace(/\\qs.*?\\qs\*/g, '').replace(/\|[^\\]*(?=\\\+?w\*)/g, '').replace(/\\\+?[a-z]+\d*\*/g, '').replace(/\\\+?(w|wj|wh|bk|add|nd)\s/g, '');
  for (const raw of usfm.split(/\r?\n/)) {
    const [, mark = '', rest = raw] = raw.match(/^\\([a-z]+\d*)\s?(.*)$/) ?? [];
    let text = rest;
    if (mark === 'c') { c = Number(rest); v = ''; gap = '\n\n'; continue; }
    if (mark === 'v') { const m = rest.match(/^(\d+)(?:-\d+)?\s?(.*)$/); v = `${c}:${m[1]}`; verses.set(v, ''); text = m[2]; }
    else if (/^(p|m|pi1|mi|nb|b|pc)$/.test(mark)) gap = '\n\n';
    else if (/^(q\d|li1)$/.test(mark)) gap = gap === '\n\n' ? gap : '\n';
    else if (mark && !/^(w|wj|f|x)$/.test(mark)) continue;
    else if (!mark) text = raw;
    else text = raw;
    text = clean(text).replace(/\s+/g, ' ').trim();
    if (!text || !v) continue;
    verses.set(v, verses.get(v) + (gap || (verses.get(v) ? ' ' : '')) + text);
    gap = '';
  }
  return verses;
}

/** Catholic lectionaries number some verses the Hebrew way. Each rule: chapter, first verse, last verse, then what to add to each. */
const MOVES = {
  GEN: [[32, 1, 1, -1, 54], [32, 2, 33, 0, -1]], EXO: [[7, 26, 29, 1, -25], [8, 1, 28, 0, 4], [21, 37, 37, 1, -36], [22, 1, 30, 0, 1]], LEV: [[5, 20, 26, 1, -19], [6, 1, 23, 0, 7]],
  NUM: [[17, 1, 15, -1, 35], [17, 16, 28, 0, -15], [30, 1, 1, -1, 39], [30, 2, 17, 0, -1]], DEU: [[13, 1, 1, -1, 31], [13, 2, 19, 0, -1], [23, 1, 1, -1, 29], [23, 2, 26, 0, -1], [28, 69, 69, 1, -68], [29, 1, 28, 0, 1]],
  '1SA': [[21, 1, 1, -1, 41], [21, 2, 16, 0, -1], [24, 1, 1, -1, 28], [24, 2, 23, 0, -1]], '2SA': [[19, 1, 1, -1, 32], [19, 2, 44, 0, -1]], '1KI': [[5, 1, 14, -1, 20], [5, 15, 32, 0, -14]], '2KI': [[12, 1, 1, -1, 20], [12, 2, 22, 0, -1]],
  '1CH': [[5, 27, 41, 1, -26], [6, 1, 66, 0, 15]], '2CH': [[1, 18, 18, 1, -17], [2, 1, 17, 0, 1], [13, 23, 23, 1, -22], [14, 1, 14, 0, 1]], NEH: [[3, 33, 38, 1, -32], [4, 1, 17, 0, 6], [10, 1, 1, -1, 37], [10, 2, 40, 0, -1]],
  JOB: [[40, 25, 32, 1, -24], [41, 1, 26, 0, 8]], ECC: [[4, 17, 17, 1, -16], [5, 1, 19, 0, 1]], SNG: [[7, 1, 1, -1, 12], [7, 2, 14, 0, -1]], ISA: [[8, 23, 23, 1, -22], [9, 1, 20, 0, 1], [63, 19, 19, 0, 0], [64, 1, 11, 0, 1]],
  JER: [[8, 23, 23, 1, -22], [9, 1, 25, 0, 1]], EZK: [[21, 1, 5, -1, 44], [21, 6, 37, 0, -5]], DAG: [[3, 98, 100, 1, -97], [4, 1, 34, 0, 3], [6, 1, 1, -1, 30], [6, 2, 29, 0, -1]],
  HOS: [[2, 1, 2, -1, 9], [2, 3, 25, 0, -2], [12, 1, 1, -1, 11], [12, 2, 15, 0, -1], [14, 1, 1, -1, 15], [14, 2, 10, 0, -1]], JOL: [[3, 1, 5, -1, 27], [4, 1, 21, -1, 0]], JON: [[2, 1, 1, -1, 16], [2, 2, 11, 0, -1]],
  MIC: [[4, 14, 14, 1, -13], [5, 1, 14, 0, 1]], NAM: [[2, 1, 1, -1, 14], [2, 2, 14, 0, -1]], ZEC: [[2, 1, 4, -1, 17], [2, 5, 17, 0, -4]], MAL: [[3, 19, 24, 1, -18]], ROM: [[16, 25, 27, -2, -1]],
};
const ONE = new Set([3, 4, 5, 6, 7, 8, 9, 12, 18, 19, 20, 21, 22, 30, 31, 34, 36, 38, 39, 40, 41, 42, 44, 45, 46, 47, 48, 49, 53, 55, 56, 57, 58, 59, 61, 62, 63, 64, 65, 67, 68, 69, 70, 75, 76, 77, 80, 81, 83, 84, 85, 88, 89, 92, 102, 108, 140, 142]);
const TWO = new Set([51, 52, 54, 60]);
const move = (book, c, v) => {
  if (book === 'PSA') {
    if (c === 13) return v < 6 ? [[c, v - 1]] : [[c, 5], [c, 6]];
    return [[c, v - (TWO.has(c) ? 2 : ONE.has(c) ? 1 : 0)]];
  }
  const r = (MOVES[book] ?? []).find(([ch, a, b]) => ch === c && v >= a && v <= b);
  return [r ? [c + r[3], v + r[4]] : [c, v]];
};

/** "John 18:1-19:42" or "Psalm 51:3-4, 5-6ab" as the book and a list of ranges, in the lectionary's own numbers. */
export function parseRef(ref) {
  const [, book, rest] = ref.match(/^((?:\d )?[A-Za-z ]+?) ([A-F]?\d*:?\d.*|[A-F]:\d.*)$/) ?? [];
  if (!CODES[book]) throw Error(`Book? ${ref}`);
  let c = 0;
  const num = (x) => (/[A-F]/.test(x) ? x : Number(x));
  return { book, ranges: rest.split(/[,;]| and /).map((x) => x.trim()).filter(Boolean).map((x) => {
    const m = x.match(/^(?:([A-F]|\d+):)?(\d+)[a-z]*(?:\s*-\s*(?:(\d+):)?(\d+)[a-z]*)?$/i);
    if (!m) throw Error(`Verses? ${ref} at ${x}`);
    if (m[1]) c = num(m[1]);
    const from = [c, Number(m[2])];
    if (m[3]) c = num(m[3]);
    return [from, m[4] ? [c, Number(m[4])] : from];
  }) };
}
export const tidy = (ref) => ref.replace(/\u00a0/g, ' ').replace(/&/g, 'and').replace(/: +(?=\d)/g, ':').replace(/(\d) ([a-z]{1,4})(?=[-,]|$)/g, '$1$2').split(/\s+or\s+/)[0].replace(/[—–]/g, '-').replace('Jonah 1:1-2:1-2,', 'Jonah 1:1-2:2,').replace(/\s+-\s+/g, '-').replace(/(\d)([A-Z]+)\b/g, (_, n, l) => n + l.toLowerCase()).replace(/(\d[a-z]*-\d+[a-z]*)-(\d)/g, '$1, $2').replace(/[.\s]+$/, '').replace(/\s+/g, ' ');

/** The words of a passage. Whole verses, even where the lectionary uses part of one. */
export function passage(books, ref) {
  const { book, ranges } = parseRef(ref), code = CODES[book], all = books(code), keys = [...all.keys()], used = new Set();
  let out = '', last = -2;
  for (const [[c1, v1], [c2, v2]] of ranges) {
    const at = (c, v, end) => {
      // The additions to Esther have letters for chapters. C is the end of chapter 4.
      if (c === 'C') return keys.indexOf(`4:${17 + v}`);
      if (code === 'PSA' && v - (TWO.has(c) ? 2 : ONE.has(c) ? 1 : 0) < 1) return keys.indexOf(`${c}:1`);
      const m = move(code, c, v), [a, b] = m[end ? m.length - 1 : 0];
      return keys.indexOf(`${a}:${b}`);
    };
    const a = at(c1, v1, false), b = at(c2, v2, true);
    if (a < 0 || b < a) throw Error(`Not in the text: ${ref} ${c1}:${v1}-${c2}:${v2}`);
    for (let i = a; i <= b; i++) {
      if (used.has(i)) continue;
      used.add(i);
      const t = all.get(keys[i]);
      out += !out ? t.trimStart() : i === last + 1 ? (/^\n/.test(t) ? t : ` ${t}`) : `\n\n${t.trimStart()}`;
      last = i;
    }
  }
  return out.replace(/ +\n/g, '\n').trim();
}
export const library = (folder) => {
  const dir = `${folder}/source/usfm/`, files = readdirSync(dir), seen = new Map();
  return (code) => { if (!seen.has(code)) seen.set(code, readBook(readFileSync(dir + files.find((f) => f.includes(`-${code}eng`)), 'utf8'))); return seen.get(code); };
};

/** The list has no psalm for February 1, 2027. Most US dioceses move the Ascension to Sunday, so its Thursday keeps the weekday readings. */
const CHANGES = { '2027-02-01': { readings: { firstReading: 'Hebrews 11:32-40', psalm: 'Psalm 31:20, 21, 22, 23, 24', gospel: 'Mark 5:1-20' } },
   '2027-05-06': { name: 'Thursday of the 6th week of Easter', readings: { firstReading: 'Acts 18:1-8', psalm: 'Psalm 98:1, 2-3ab, 3cd-4', gospel: 'John 16:16-20' } },
  '2027-05-09': { name: 'The Ascension of the Lord' }, '2027-11-25': { name: 'Thanksgiving Day' } };
/** Passages the World English Bible numbers in its own way, with the verses to use there. */
const ELSEWHERE = { 'Sirach 17:20-24': 'Sirach 17:24-29', 'Romans 16:3-9, 16, 22-27': 'Romans 16:3-9, 16, 22-23, 25-27' };
/** Where the lectionary uses only part of a verse and the rest would jar: what to start from, and what to stop before. */
const CUTS = {
  'Isaiah 25:6-10a': ['', 'Moab will be'], 'Tobit 6:10-11; 7:1bcde, 9-17; 8:4-9a': ['', 'Raguel arose, and went'], 'Tobit 3:1-11a, 16-17a': ['', 'At that very time'], 'Zephaniah 3:14-18a': ['', 'I will remove those'],
  'Isaiah 58:1-9a': ['', '“If you take away'], 'Isaiah 58:9b-14': ['“If you take away', ''], 'Judges 11:29-39a': ['', 'She was a virgin. It'], 'Acts 7:51-8:1a': ['', 'A great persecution'], 'Acts 8:1b-8': ['A great persecution', ''],
  'John 14:27-31a': ['', 'Arise, let’s go'], 'John 16:23b-28': ['Most certainly', ''], 'John 17:1-11a': ['', 'Holy Father, keep'], 'John 17:11b-19': ['Holy Father, keep', ''], 'Acts 12:24-13:5a': ['', 'They also had John'],
  '1 John 2:1-5a': ['', 'This is how we know that we are in him'], 'Romans 7:18-25a': ['', 'So then with the mind'], 'Romans 8:31b-34': ['If God is for us', ''], 'Matthew 5:1-12a': ['', 'For that is how they'], 'Judges 6:11-24a': ['', 'To this day it is'],
  'Isaiah 50:4-9a': ['', 'Behold, they will all'], 'Isaiah 50:5-9a': ['', 'Behold, they will all'], 'Luke 9:43b-45': ['But while all', ''], '1 Corinthians 12:3b-7, 12-13': ['No one can say', ''], '1 Corinthians 6:13c-15a, 17-20': ['But the body is', ''],
};
const trim = (ref, text) => {
  const [from, to] = CUTS[ref] ?? ['', ''], a = from ? text.indexOf(from) : 0, b = to ? text.lastIndexOf(to) : text.length;
  if (a < 0 || b < 0) throw Error(`Cut not found: ${ref}`);
  return text.slice(a, b).trim();
};
const KINDS = [['firstReading', 'First reading'], ['psalm', 'Psalm'], ['secondReading', 'Second reading']];

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [api, webc, from, to] = process.argv.slice(2), books = library(webc), json = (f) => JSON.parse(readFileSync(f, 'utf8'));
  mkdirSync('public/readings', { recursive: true });
  for (let m = from; m <= to; m = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 1)).toISOString().slice(0, 7)) {
    const days = {}, y = m.slice(0, 4);
    for (let d = new Date(`${m}-01T00:00:00Z`); d.toISOString().startsWith(m); d.setUTCDate(d.getUTCDate() + 1)) {
      const date = d.toISOString().slice(0, 10), file = `${date.slice(5)}.json`, c = CHANGES[date], r = c?.readings ?? json(`${api}/readings/${y}/${file}`).readings;
      const get = (ref) => { const t = tidy(ref); return { ref: t, text: trim(t, passage(books, ELSEWHERE[t] ?? t)) }; };
      days[date] = { name: c?.name ?? json(`${api}/liturgical-calendar/${y}/${file}`).celebration.name.split('/')[0], gospel: get(r.gospel), others: KINDS.flatMap(([k, kind]) => (r[k] ? [{ kind, ...get(r[k]) }] : [])) };
    }
    writeFileSync(`public/readings/${m}.json`, JSON.stringify(days));
  }
}
