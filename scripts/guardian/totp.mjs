import { createHmac } from 'node:crypto';

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const PERIOD_MS = 30_000;

function decodeBase32(text) {
  let bits = '';
  for (const char of text.replaceAll('=', '').toUpperCase()) {
    const value = BASE32.indexOf(char);
    if (value < 0) throw new Error('secreto base32 inválido');
    bits += value.toString(2).padStart(5, '0');
  }
  return Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => Number.parseInt(byte, 2)));
}

/** TOTP de RFC 6238 (SHA-1, 6 dígitos, 30 s) para el instante `atMs`. */
export function totp(secret, atMs = Date.now()) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(atMs / PERIOD_MS)));
  const mac = createHmac('sha1', decodeBase32(secret)).update(counter).digest();
  const offset = mac.at(-1) & 0x0f;
  return String((mac.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0');
}

const realClock = {
  now: () => Date.now(),
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

/**
 * Código de un paso que todavía no se usó con ese secreto (guardian rechaza repetirlo): si hace falta espera al
 * siguiente. `used` guarda el último paso usado por secreto y lo persiste quien llama.
 */
export async function nextTotp(secret, used, clock = realClock) {
  const last = used[secret] ?? -1;
  if (Math.floor(clock.now() / PERIOD_MS) <= last) {
    await clock.sleep((last + 1) * PERIOD_MS - clock.now() + 250);
  }
  const now = clock.now();
  used[secret] = Math.floor(now / PERIOD_MS);
  return totp(secret, now);
}
