// Quick pronunciation check: one sentence with and without the dictionary, in the guide voice.
//   node scripts/guia/muestra.mjs ["texto"]
// Output: scripts/guia/.tmp/muestras-voz/{sin,con}-diccionario.mp3
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fishKey, fishSpeak } from './fishVoice.mjs';
import { loadPronunciation } from './pronunciation.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const OUT = path.join(HERE, '.tmp/muestras-voz');
const TEXT = process.argv[2]
  || 'Bienvenido a CM Traffic Studio. Para entrar, pulsa Sign in with Google. Después ve a Placements, selecciona las filas y pulsa Push to CM360. En Creatives, usa Batch Upload o Unassign, y revisa los Default Ads en cada site de DV360 y Quantcast.';

const key = fishKey(ROOT);
if (!key) throw new Error('Falta FISH_AUDIO_API_KEY');
fs.mkdirSync(OUT, { recursive: true });
const say = loadPronunciation(path.join(HERE, 'pronunciacion.json'));
const cacheDir = path.join(HERE, '.cache/voz');
await fishSpeak({ key, text: TEXT, file: path.join(OUT, 'sin-diccionario.mp3'), cacheDir });
await fishSpeak({ key, text: say(TEXT), file: path.join(OUT, 'con-diccionario.mp3'), cacheDir });
console.log(`Texto enviado con diccionario:\n  ${say(TEXT)}\n${OUT}`);
