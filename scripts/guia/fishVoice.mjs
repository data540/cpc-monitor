// Fish Audio text-to-speech (https://fish.audio). The key comes from FISH_AUDIO_API_KEY (environment or .env.local).
// Each sentence is cached by its text + voice, so regenerating a video only pays for the sentences that changed.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const FISH_VOICE_ID = process.env.GUIA_FISH_VOICE || 'e8c4bf4a0a2d481991acf8bd1c25e2e0';
const MODEL = process.env.GUIA_FISH_MODEL || 's1';

/** FISH_AUDIO_API_KEY from the environment or the app's .env.local. */
export const fishKey = (root) => {
  if (process.env.FISH_AUDIO_API_KEY) return process.env.FISH_AUDIO_API_KEY.trim();
  try {
    const env = fs.readFileSync(path.join(root, '.env.local'), 'utf8');
    return (env.match(/^\s*FISH_AUDIO_API_KEY\s*=\s*["']?([^"'\r\n]+)["']?/m) || [])[1]?.trim();
  } catch {
    return undefined;
  }
};

/** MP3 of `text` in `file`, reusing the cache in `cacheDir`. */
export const fishSpeak = async ({ key, text, file, cacheDir, voice = FISH_VOICE_ID }) => {
  fs.mkdirSync(cacheDir, { recursive: true });
  const hash = crypto.createHash('sha1').update(`${MODEL}|${voice}|${text}`).digest('hex').slice(0, 16);
  const cached = path.join(cacheDir, `${hash}.mp3`);
  if (!fs.existsSync(cached)) {
    const res = await fetch('https://api.fish.audio/v1/tts', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', model: MODEL },
      body: JSON.stringify({ text, reference_id: voice, format: 'mp3', mp3_bitrate: 128, normalize: true, latency: 'normal' }),
    });
    const body = Buffer.from(await res.arrayBuffer());
    if (!res.ok) throw new Error(`Fish Audio ${res.status}: ${body.toString('utf8').slice(0, 200)}`);
    fs.writeFileSync(cached, body);
  }
  fs.copyFileSync(cached, file);
};

// `node scripts/guia/fishVoice.mjs "texto" salida.mp3`: one-off test.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const root = path.resolve(path.dirname(process.argv[1]), '../..');
  const key = fishKey(root);
  if (!key) { console.error('Falta FISH_AUDIO_API_KEY'); process.exit(1); }
  const [text, out] = process.argv.slice(2);
  fishSpeak({ key, text, file: out, cacheDir: path.join(root, 'scripts/guia/.cache/voz') })
    .then(() => console.log(`ok ${fs.statSync(out).size} bytes`))
    .catch((e) => { console.error(e.message); process.exit(1); });
}
