import { describe, expect, it } from 'vitest';
import { parseRuntimeEnv } from './env';

describe('GUARDIAN_CONSOLE_URL', () => {
  it('acepta una URL http o https y trata el vacío como ausente', () => {
    expect(parseRuntimeEnv({ GUARDIAN_CONSOLE_URL: 'https://id.example.test' })).toMatchObject({
      GUARDIAN_CONSOLE_URL: 'https://id.example.test',
    });
    expect(parseRuntimeEnv({ GUARDIAN_CONSOLE_URL: '' }).GUARDIAN_CONSOLE_URL).toBeUndefined();
  });

  it.each(['javascript:alert(1)', 'ftp://example.test', 'consola'])('rechaza %s', (value) => {
    expect(() => parseRuntimeEnv({ GUARDIAN_CONSOLE_URL: value })).toThrow(/GUARDIAN_CONSOLE_URL/);
  });
});
