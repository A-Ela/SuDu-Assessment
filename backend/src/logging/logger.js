/** One JSON object per line, which log platforms can index without parsing rules. */
export function createLogger(write = (line) => process.stdout.write(`${line}\n`)) {
  const log = (level) => (event, fields) =>
    write(JSON.stringify({ time: new Date().toISOString(), level, event, ...fields }));

  return { info: log('info'), error: log('error') };
}

export const silentLogger = { info: () => {}, error: () => {} };
