export function logInfo(event, meta = {}) {
  console.info(JSON.stringify({ level: 'info', event, ts: new Date().toISOString(), ...meta }));
}

export function logError(event, err, meta = {}) {
  console.error(
    JSON.stringify({
      level: 'error',
      event,
      ts: new Date().toISOString(),
      message: err?.message || String(err),
      stack: process.env.NODE_ENV === 'production' ? undefined : err?.stack,
      ...meta,
    })
  );
}
