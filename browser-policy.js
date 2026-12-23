const sites = [
  'https://vel.veerashaivamart.in',
  'https://veerashaivamart.in',
  'https://vel-demo-80846.web.app',
  'https://vel-demo-80846.firebaseapp.com',
];

export function browserPolicy(env) {
  const production = env.RENDER === 'true' || env.NODE_ENV === 'production';
  const origins = new Set(sites);
  if (!production) {
    for (const host of ['localhost', '127.0.0.1']) {
      for (const port of [3000, 4173, 5173, 5174, 5175]) {
        origins.add(`http://${host}:${port}`);
      }
    }
  }
  const preferred = env.FRONTEND_URL?.replace(/\/$/, '');
  return {
    frontend: origins.has(preferred) ? preferred : sites[0],
    // Native apps and server clients can omit Origin. Authentication is separate.
    accepts: origin => origin === undefined || origins.has(origin),
    origins: [...origins],
  };
}
