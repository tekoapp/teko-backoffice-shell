/** Fija `values` en el texto de un `.env`: pisa las claves presentes y agrega al final las que faltan. */
export function setEnvValues(source, values) {
  const pending = new Map(Object.entries(values));
  const lines = source.replace(/\n$/, '').split('\n');
  const result = lines.map((line) => {
    const key = /^([A-Z][A-Z0-9_]*)=/.exec(line)?.[1];
    if (!key || !(key in values)) return line;
    pending.delete(key);
    return `${key}=${values[key]}`;
  });
  for (const [key, value] of pending) result.push(`${key}=${value}`);
  return `${result.join('\n')}\n`;
}
