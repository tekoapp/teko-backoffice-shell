import { describe, expect, it, vi } from 'vitest';
import { totp, nextTotp } from './totp.mjs';

// Vectores de RFC 6238 (SHA-1) recortados a 6 dígitos; el secreto es "12345678901234567890" en base32.
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

describe('totp', () => {
  it.each([
    [59, '287082'],
    [1111111109, '081804'],
    [2000000000, '279037'],
  ])('en t=%i s da %s', (seconds, code) => {
    expect(totp(SECRET, seconds * 1000)).toBe(code);
  });
});

describe('nextTotp', () => {
  const clock = (start) => {
    const state = { now: start };
    return {
      now: () => state.now,
      sleep: vi.fn(async (ms) => {
        state.now += ms;
      }),
    };
  };

  it('usa el paso actual si todavía no se usó y lo anota', async () => {
    const time = clock(59_000);
    const used = {};

    expect(await nextTotp(SECRET, used, time)).toBe('287082');
    expect(used[SECRET]).toBe(1);
    expect(time.sleep).not.toHaveBeenCalled();
  });

  it('espera al paso siguiente en lugar de repetir un código', async () => {
    const time = clock(59_000);
    const used = { [SECRET]: 1 };

    const code = await nextTotp(SECRET, used, time);

    expect(time.sleep).toHaveBeenCalledTimes(1);
    expect(used[SECRET]).toBe(2);
    expect(code).toBe(totp(SECRET, 60_000));
  });
});
