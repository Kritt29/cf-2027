import express from 'express';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

if (!process.env.FIREBASE_PROJECT_ID) throw new Error('Set FIREBASE_PROJECT_ID before starting registration.');
if (!process.env.FIRESTORE_EMULATOR_HOST && !process.env.GOOGLE_APPLICATION_CREDENTIALS) {
  throw new Error('Set GOOGLE_APPLICATION_CREDENTIALS to the server’s credential file.');
}

const { handleRegistration } = await import('./registration-handler.js');
const root = fileURLToPath(new URL('../', import.meta.url));
const { headers: headerRules } = JSON.parse(readFileSync(join(root, 'vercel.json'), 'utf8'));
const app = express();
app.disable('x-powered-by');

app.use((req, res, next) => {
  for (const rule of headerRules) {
    if (!new RegExp('^' + rule.source + '$').test(req.path)) continue;
    for (const { key, value } of rule.headers) res.set(key, value);
  }
  next();
});

app.get('/healthz', (_req, res) => res.type('text').send('OK'));

// This host uses one instance. The caps limit demand on the shared Firestore
// quota during bursts. Firestore also enforces its own daily Spark quota.
let minute = 0;
let day = 0;
let minuteRequests = 0;
let dayRequests = 0;
app.all('/api/registration', (req, res, next) => {
  res.set('Cache-Control', 'no-store');
  const now = Date.now();
  const currentMinute = Math.floor(now / 60_000);
  const currentDay = Math.floor(now / 86_400_000);
  if (currentMinute !== minute) { minute = currentMinute; minuteRequests = 0; }
  if (currentDay !== day) { day = currentDay; dayRequests = 0; }
  if (dayRequests >= 7_500 || minuteRequests >= 180) {
    const reset = dayRequests >= 7_500 ? (day + 1) * 86_400_000 : (minute + 1) * 60_000;
    return res.set('Retry-After', String(Math.ceil((reset - now) / 1000)))
      .status(429).json({ error: 'Registration is busy. Please try again later.' });
  }
  dayRequests++;
  minuteRequests++;
  next();
}, express.json({ limit: 20_000 }), handleRegistration);

app.get('/', (_req, res) => res.sendFile(join(root, 'index.html')));
for (const directory of ['app', 'assets', 'registration']) {
  app.use('/' + directory, express.static(join(root, directory), { dotfiles: 'deny' }));
}

app.use((error, _req, res, _next) => {
  if (error.type === 'entity.too.large') return res.status(413).json({ error: 'Request too large.' });
  if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  return res.status(500).json({ error: 'Registration service is temporarily unavailable.' });
});

const port = Number(process.env.PORT || 4196);
app.listen(port, process.env.RENDER === 'true' ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`CyberFest registration listening on port ${port}`);
});
