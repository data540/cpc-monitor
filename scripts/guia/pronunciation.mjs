// Rewrites English terms the way they should sound (scripts/guia/pronunciacion.json) before the text goes to the voice.
import fs from 'node:fs';

const LETTER = 'A-Za-zÀ-ÖØ-öø-ÿ0-9';
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Acronyms (no lowercase letter, e.g. USA, ID, IO) only match in capitals, so Spanish "usa" or "id" stay untouched.
const isAcronym = (term) => !/[a-zà-öø-ÿ]/.test(term);

/** (text) => text with every dictionary term replaced, longest terms first, whole words, any case (acronyms: exact case). */
export const loadPronunciation = (file) => {
  const dict = JSON.parse(fs.readFileSync(file, 'utf8'));
  const terms = Object.entries(dict)
    .filter(([k]) => !k.startsWith('_'))
    .sort(([a], [b]) => b.length - a.length)
    .map(([term, sound]) => ({
      re: new RegExp(`(?<![${LETTER}])${escape(term)}(?![${LETTER}])`, isAcronym(term) ? 'g' : 'gi'),
      sound,
    }));
  return (text) => {
    // Placeholders so a replacement is never matched again by a shorter term.
    const found = [];
    let out = text;
    for (const { re, sound } of terms) {
      out = out.replace(re, () => `\u0000${found.push(sound) - 1}\u0000`);
    }
    return out.replace(/\u0000(\d+)\u0000/g, (_, i) => found[Number(i)]);
  };
};
