import { describe, expect, it } from 'vitest';
import { setEnvValues } from './env-file.mjs';

describe('setEnvValues', () => {
  it('pisa las claves existentes, agrega las que faltan y respeta el resto', () => {
    const source = '# cabecera\nPORT=3201\nAUTH_GUARDIAN_CLIENT_ID=teko-backoffice\nVACIA=\n';

    const result = setEnvValues(source, {
      AUTH_GUARDIAN_CLIENT_ID: 'cl_1',
      VACIA: 'x',
      NUEVA: 'y',
    });

    expect(result).toBe('# cabecera\nPORT=3201\nAUTH_GUARDIAN_CLIENT_ID=cl_1\nVACIA=x\nNUEVA=y\n');
  });
});
