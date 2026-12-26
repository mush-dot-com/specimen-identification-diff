const fields = ['canonical', 'authorship', 'identifiedBy', 'dateIdentified'];

function snapshot(record) {
  if (record === null || typeof record !== 'object' ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(record))) {
    throw new TypeError('expected an identification record (plain object)');
  }
  return Object.fromEntries(fields.map(field => {
    const d = Object.getOwnPropertyDescriptor(record, field);
    if (!d) return [field, undefined]; // never infer missing values
    if (!('value' in d) || !(d.value === null || typeof d.value === 'string')) {
      throw new TypeError(field + ' must be a string or null when present');
    }
    return [field, d.value];
  }));
}

const spaceFold = s => s.trim().replace(/\s+/gu, ' ');
const unknownEpithets = new Set(['sp', 'spp', 'indet', 'cf', 'aff']);
// Syntax gate only; it is not a taxonomic name validator.
const latinWord = /^(?=\p{Script=Latin})[\p{Script=Latin}\p{M}]+(?:-[\p{Script=Latin}\p{M}]+)*$/u;
function splitBinomial(value) {
  const parts = spaceFold(value.normalize('NFC')).split(' ');
  if (parts.length !== 2) return null;
  const [genus, epithet] = parts;
  if (!/^\p{Lu}/u.test(genus) || !/^\p{Ll}/u.test(epithet) ||
      !latinWord.test(genus) || !latinWord.test(epithet) || unknownEpithets.has(epithet)) return null;
  return parts;
}

function parseDiffOptions(options) {
  if (options === undefined) return { detectTransposition: false };
  if (options === null || typeof options !== 'object' || Array.isArray(options) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(options))) {
    throw new TypeError('options must be a plain object');
  }
  if (Reflect.ownKeys(options).some(k => k !== 'detectTransposition')) {
    throw new TypeError('unknown diff option');
  }
  const d = Object.getOwnPropertyDescriptor(options, 'detectTransposition');
  if (!d) return { detectTransposition: false };
  if (!('value' in d) || typeof d.value !== 'boolean') {
    throw new TypeError('detectTransposition must be a boolean');
  }
  return { detectTransposition: d.value };
}

// A linear scan over NFC Unicode code points, not UTF-16 code units.
// No dictionary, edit script/suggestion, or O(n*m) distance matrix.
function oneEdit(source, target) {
  const a = [...source], b = [...target];
  if (Math.abs(a.length - b.length) > 1) return null;
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  if (a.length === b.length && i === a.length) return null;
  let x = i + (a.length >= b.length ? 1 : 0);
  let y = i + (b.length >= a.length ? 1 : 0);
  while (x < a.length && y < b.length && a[x] === b[y]) { x++; y++; }
  if (x !== a.length || y !== b.length) return null;
  return a.length === b.length ? 'substitution' : a.length < b.length ? 'insertion' : 'deletion';
}

function isAdjacentTransposition(source, target) {
  const a = [...source], b = [...target];
  if (a.length !== b.length || a.length < 2) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (i + 1 >= a.length || a[i] !== b[i + 1] || a[i + 1] !== b[i]) return false;
  for (let j = i + 2; j < a.length; j++) {
    if (a[j] !== b[j]) return false;
  }
  return true;
}

/** Compare two chronological snapshots in caller-supplied order. No write-back or inference. */
export function diffIdentification(before, after, options) {
  const a = snapshot(before), b = snapshot(after);
  const { detectTransposition } = parseDiffOptions(options);
  const changes = [], hints = [];
  for (const field of fields) {
    const from = a[field], to = b[field];
    if (from === to) continue;
    changes.push({field, from, to}); // preserve exact original strings, null and absent (undefined)
    if (typeof from !== 'string' || typeof to !== 'string') continue;
    if (spaceFold(from) === spaceFold(to)) {
      hints.push({code:'WHITESPACE_ONLY', fields:[field]});
    } else if (from.normalize('NFC') === to.normalize('NFC')) {
      hints.push({code:'UNICODE_NORMALIZATION_ONLY', fields:[field]});
    } else if (field === 'canonical') {
      const left = splitBinomial(from), right = splitBinomial(to);
      if (left && right && left[0] === right[0]) {
        const operation = oneEdit(left[1], right[1]);
        if (operation) hints.push({code:'POSSIBLE_EPITHET_TYPO', fields:[field], operation});
        else if (detectTransposition && isAdjacentTransposition(left[1], right[1])) {
          hints.push({code:'POSSIBLE_EPITHET_TRANSPOSITION', fields:[field]});
        }
      }
    }
  }
  if (typeof a.authorship === 'string' && a.authorship.trim() !== '' &&
      typeof a.identifiedBy === 'string' && a.identifiedBy.trim() !== '' &&
      a.authorship !== a.identifiedBy &&
      a.authorship === b.identifiedBy && a.identifiedBy === b.authorship) {
    hints.push({code:'POSSIBLE_ROLE_SWAP', fields:['authorship','identifiedBy']});
  }
  return {changes, hints};
}
