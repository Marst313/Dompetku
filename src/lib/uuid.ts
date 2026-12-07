/**
 * UUID v7 (RFC 9562): 48-bit timestamp ms + acak. Terurut waktu → siap sinkron.
 */
import { getRandomValues } from 'expo-crypto';

const hex = (b: number) => b.toString(16).padStart(2, '0');

export function uuidv7(now: number = Date.now(), random: Uint8Array = getRandomValues(new Uint8Array(10))): string {
  const bytes = new Uint8Array(16);
  // 48-bit unix ms, big-endian
  let ts = now;
  for (let i = 5; i >= 0; i--) {
    bytes[i] = ts % 256;
    ts = Math.floor(ts / 256);
  }
  bytes.set(random.subarray(0, 10), 6);
  bytes[6] = (bytes[6] & 0x0f) | 0x70; // versi 7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // varian RFC

  const h = Array.from(bytes, hex).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
