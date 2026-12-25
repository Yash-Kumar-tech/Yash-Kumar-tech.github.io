import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Citation metadata repository and resolver for paper notes & blog posts.
 * Automatically loads all `.bib` files from `src/citations/`.
 */

const CITATIONS_DIR = fileURLToPath(new URL('../citations', import.meta.url));

function decodeLatex(str) {
  if (!str) return '';
  const ACCENT_MAP = {
    "'": { a:'á', e:'é', i:'í', o:'ó', u:'ú', y:'ý', c:'ć', n:'ń', s:'ś', z:'ź',
           A:'Á', E:'É', I:'Í', O:'Ó', U:'Ú', Y:'Ý', C:'Ć', N:'Ń', S:'Ś', Z:'Ź' },
    '`': { a:'à', e:'è', i:'ì', o:'ò', u:'ù',
           A:'À', E:'È', I:'Ì', O:'Ò', U:'Ù' },
    '^': { a:'â', e:'ê', i:'î', o:'ô', u:'û',
           A:'Â', E:'Ê', I:'Î', O:'Ô', U:'Û' },
    '"': { a:'ä', e:'ë', i:'ï', o:'ö', u:'ü', y:'ÿ',
           A:'Ä', E:'Ë', I:'Ï', O:'Ö', U:'Ü', Y:'Ÿ' },
    '~': { a:'ã', n:'ñ', o:'õ',
           A:'Ã', N:'Ñ', O:'Õ' },
    'c': { c:'ç', C:'Ç', s:'ş', S:'Ş', t:'ţ', T:'Ţ' },
    'v': { c:'č', r:'ř', s:'š', z:'ž',
           C:'Č', R:'Ř', S:'Š', Z:'Ž' },
    '=': { a:'ā', e:'ē', i:'ī', o:'ō', u:'ū',
           A:'Ā', E:'Ē', I:'Ī', O:'Ō', U:'Ū' },
    'r': { a:'å', A:'Å' },
    'u': { a:'ă', g:'ğ', A:'Ă', G:'Ğ' },
    'H': { o:'ő', u:'ű', O:'Ő', U:'Ű' },
    '.': { z:'ż', Z:'Ż' },
  };

  return str
    .replace(/\{\\(['`^"~=.cvruH])\s*\{?([A-Za-z])\}?\}/g, (m, acc, ch) => ACCENT_MAP[acc]?.[ch] ?? m)
    .replace(/\\(['`^"~=.cvruH])\{([A-Za-z])\}/g, (m, acc, ch) => ACCENT_MAP[acc]?.[ch] ?? m)
    .replace(/\\(['`^"~=])([A-Za-z])/g, (m, acc, ch) => ACCENT_MAP[acc]?.[ch] ?? m)
    .replace(/\{\\ss\}|\\ss\b/g, 'ß')
    .replace(/\{\\o\}|\\o\b/g, 'ø')
    .replace(/\{\\O\}|\\O\b/g, 'Ø')
    .replace(/\{\\l\}|\\l\b/g, 'ł')
    .replace(/\{\\L\}|\\L\b/g, 'Ł')
    .replace(/\{\\ae\}|\\ae\b/g, 'æ')
    .replace(/\{\\AE\}|\\AE\b/g, 'Æ')
    .replace(/\{\\oe\}|\\oe\b/g, 'œ')
    .replace(/\{\\OE\}|\\OE\b/g, 'Œ')
    .replace(/\\([&%_#])/g, '$1');
}

function stripOuterDelimiters(val) {
  let s = val.trim();
  while (
    (s.startsWith('{') && s.endsWith('}')) ||
    (s.startsWith('"') && s.endsWith('"'))
  ) {
    s = s.slice(1, -1).trim();
  }
  return decodeLatex(s).replace(/--/g, '–').replace(/\s+/g, ' ');
}

function formatAuthors(rawAuthor) {
  if (!rawAuthor) return '';
  const parts = rawAuthor
    .split(/\s+and\s+/i)
    .map((p) => p.trim())
    .filter(Boolean);

  let hasOthers = false;
  const names = [];
  for (const part of parts) {
    if (part.toLowerCase() === 'others') {
      hasOthers = true;
      continue;
    }
    if (part.includes(',')) {
      const [last, first] = part.split(',').map((s) => s.trim());
      names.push(first ? `${first} ${last}` : last);
    } else {
      names.push(part);
    }
  }

  if (hasOthers) {
    return `${names.slice(0, 3).join(', ')}, et al.`;
  }
  return names.join(', ');
}

function buildVenue(fields) {
  if (fields.venue) return fields.venue;
  const base = fields.booktitle || fields.journal || '';
  if (!base) return fields.eprint ? `arXiv:${fields.eprint}` : undefined;
  const extras = [];
  if (fields.volume) extras.push(`vol. ${fields.volume}`);
  if (fields.number) extras.push(`no. ${fields.number}`);
  if (fields.pages) extras.push(`pp. ${fields.pages}`);
  return extras.length ? `${base}, ${extras.join(', ')}` : base;
}

function parseBibFields(body) {
  const fields = {};
  let i = 0;
  const n = body.length;

  while (i < n) {
    while (i < n && /[\s,]/.test(body[i])) i++;
    if (i >= n) break;

    const eqIdx = body.indexOf('=', i);
    if (eqIdx === -1) break;
    const name = body.slice(i, eqIdx).trim().toLowerCase();
    i = eqIdx + 1;
    while (i < n && /\s/.test(body[i])) i++;
    if (i >= n) break;

    let value = '';
    if (body[i] === '{') {
      let depth = 0;
      const start = i;
      while (i < n) {
        if (body[i] === '{') depth++;
        else if (body[i] === '}') {
          depth--;
          if (depth === 0) {
            i++;
            break;
          }
        }
        i++;
      }
      value = body.slice(start, i);
    } else if (body[i] === '"') {
      const start = i++;
      while (i < n && body[i] !== '"') {
        if (body[i] === '\\') i++;
        i++;
      }
      if (i < n) i++;
      value = body.slice(start, i);
    } else {
      const start = i;
      while (i < n && body[i] !== ',') i++;
      value = body.slice(start, i);
    }

    fields[name] = stripOuterDelimiters(value);
  }
  return fields;
}

function parseBibFile(content) {
  const entries = {};
  let i = 0;
  const n = content.length;

  while (i < n) {
    const at = content.indexOf('@', i);
    if (at === -1) break;
    const braceOpen = content.indexOf('{', at);
    if (braceOpen === -1) break;

    const entryType = content.slice(at + 1, braceOpen).trim().toLowerCase();
    let depth = 0;
    let j = braceOpen;
    while (j < n) {
      if (content[j] === '{') depth++;
      else if (content[j] === '}') {
        depth--;
        if (depth === 0) break;
      }
      j++;
    }
    i = j + 1;

    if (entryType === 'comment' || entryType === 'preamble' || entryType === 'string') {
      continue;
    }

    const inner = content.slice(braceOpen + 1, j);
    const comma = inner.indexOf(',');
    if (comma === -1) continue;

    const key = inner.slice(0, comma).trim();
    const fields = parseBibFields(inner.slice(comma + 1));

    const arxivMatch =
      (fields.eprint || fields.url || fields.venue || fields.journal || '').match(
        /(\d{4}\.\d{4,5})/
      );
    const arxivId = arxivMatch ? arxivMatch[1] : null;

    const record = {
      title: fields.title || key,
      authors: formatAuthors(fields.author),
      year: fields.year ? parseInt(fields.year, 10) : undefined,
      venue: buildVenue(fields),
      url: fields.url || (arxivId ? `https://arxiv.org/abs/${arxivId}` : undefined),
    };

    entries[key] = record;
    if (arxivId && !entries[arxivId]) {
      entries[arxivId] = record;
    }
    if (fields.aliases) {
      for (const alias of fields.aliases.split(',').map((s) => s.trim()).filter(Boolean)) {
        entries[alias] = record;
      }
    }
  }

  return entries;
}

function loadAllBibCitations() {
  const map = {};
  if (!fs.existsSync(CITATIONS_DIR)) return map;

  for (const file of fs.readdirSync(CITATIONS_DIR).sort()) {
    if (!file.endsWith('.bib')) continue;
    const content = fs.readFileSync(path.join(CITATIONS_DIR, file), 'utf8');
    Object.assign(map, parseBibFile(content));
  }
  return map;
}

export const KNOWN_CITATIONS = loadAllBibCitations();

/**
 * Resolves a citation target (URL or citation key) to clean metadata.
 */
export function resolveCitation(target) {
  const cleaned = target.trim();

  // Check arXiv URL pattern: e.g. https://arxiv.org/abs/2310.16028 or https://arxiv.org/pdf/2305.19466(.pdf)
  const arxivMatch = cleaned.match(/(?:arxiv\.org\/(?:abs|pdf)\/|arxiv:)(\d{4}\.\d{4,5})(?:\.pdf)?/i);
  if (arxivMatch) {
    const arxivId = arxivMatch[1];
    if (KNOWN_CITATIONS[arxivId]) {
      return { ...KNOWN_CITATIONS[arxivId], key: arxivId };
    }
    return {
      key: arxivId,
      title: `arXiv Paper (${arxivId})`,
      authors: 'arXiv Preprint',
      year: parseInt('20' + arxivId.slice(0, 2), 10),
      venue: `arXiv:${arxivId}`,
      url: `https://arxiv.org/abs/${arxivId}`,
    };
  }

  // Check known citations by key
  if (KNOWN_CITATIONS[cleaned]) {
    return { ...KNOWN_CITATIONS[cleaned], key: cleaned };
  }

  // Check generic HTTP/HTTPS URL
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    try {
      const parsedUrl = new URL(cleaned);
      const host = parsedUrl.hostname.replace(/^www\./, '');
      const pathParts = parsedUrl.pathname.split('/').filter(Boolean);
      const lastPart = pathParts[pathParts.length - 1] || host;

      return {
        key: cleaned,
        title: decodeURIComponent(lastPart).replace(/[-_]/g, ' '),
        authors: host,
        year: undefined,
        venue: host,
        url: cleaned,
      };
    } catch {
      return { key: cleaned, title: cleaned, authors: '', url: cleaned };
    }
  }

  return {
    key: cleaned,
    title: cleaned,
    authors: 'Citation',
    year: undefined,
    venue: 'Reference',
    url: undefined,
  };
}
