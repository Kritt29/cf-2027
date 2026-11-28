import { createHash } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { feePerMember, isPaymentUtr, paymentUtrError, validateRegistration } from './registration-rules.js';

const projectId = process.env.FIREBASE_PROJECT_ID;
initializeApp(projectId ? { projectId } : undefined);
const db = getFirestore();
const digest = (value) => createHash('sha256').update(value).digest('hex');
const demo = process.env.FUNCTIONS_EMULATOR === 'true' || process.env.REGISTRATION_TEST_MODE === 'true';
const testQr = '/assets/registration-test-qr.svg';

function publicPayment(config) {
  const enabled = config?.enabled === true;
  const qrPath = config?.qrImageUrl;
  if (demo) return { open: enabled, qrImageUrl: testQr, payee: 'CyberFest test registration', demo };
  // Serve public QR images from the event host or Firebase Storage.
  const qrImageUrl = typeof qrPath === 'string' && /^\/assets\/[\w.-]+\.(png|webp|jpg|svg)$/i.test(qrPath) &&
    qrPath !== testQr ? qrPath : null;
  // A Console-only update can also point to a URL on Firebase Storage.
  let storageUrl = null;
  if (typeof qrPath === 'string') {
    try {
      const url = new URL(qrPath);
      if (url.origin === 'https://firebasestorage.googleapis.com' && !url.username && !url.password) storageUrl = url.href;
    } catch { /* A relative asset is handled above. */ }
  }
  const payee = typeof config?.payeeName === 'string' ? config.payeeName.trim().slice(0, 100) : '';
  return { open: Boolean(enabled && (qrImageUrl || storageUrl) && payee), qrImageUrl: qrImageUrl || storageUrl, payee, demo };
}

function receipt(doc) {
  return { reference: doc.reference, amount: doc.amount, status: doc.status };
}

async function register(key, body) {
  const { errors, value } = validateRegistration(body);
  if (Object.keys(errors).length) return [400, { error: 'Check your team details.', fields: errors }];
  const id = digest(key);
  const record = db.collection('registrations').doc(id);
  const config = db.doc('publicConfig/payment');
  const fingerprint = digest(JSON.stringify(value));
  return db.runTransaction(async (tx) => {
    const existing = await tx.get(record);
    if (existing.exists) {
      const current = existing.data();
      // Safe retry: the same submission returns the same receipt.
      if (current.fingerprint === fingerprint) return [200, receipt(current)];
      return [409, { error: 'This registration already exists. Reload to recover it or contact the organisers for changes.' }];
    }
    const open = publicPayment((await tx.get(config)).data()).open;
    if (!open) return [503, { error: 'Registration is not open yet.' }];
    const registration = {
      ...value, fingerprint, reference: `CF27-${id.slice(0, 16).toUpperCase()}`,
      amount: value.teamSize * feePerMember, status: 'awaiting_payment', createdAt: FieldValue.serverTimestamp(),
    };
    tx.create(record, registration);
    return [201, receipt(registration)];
  });
}

async function status(key) {
  const existing = await db.collection('registrations').doc(digest(key)).get();
  return existing.exists ? [200, receipt(existing.data())] : [404, { error: 'Registration not found.' }];
}

async function recordPayment(key, body) {
  const reference = body?.transactionReference;
  if (!isPaymentUtr(reference)) return [400, { error: paymentUtrError }];
  const record = db.collection('registrations').doc(digest(key));
  const claim = db.collection('paymentReferences').doc(digest(reference));
  return db.runTransaction(async (tx) => {
    const existing = await tx.get(record);
    if (!existing.exists) return [404, { error: 'Registration not found.' }];
    const registration = existing.data();
    if (registration.transactionReference === reference) return [200, receipt(registration)];
    if (registration.status !== 'awaiting_payment') return [409, { error: 'A payment reference is already on record. Contact the organisers to correct it.' }];
    if ((await tx.get(claim)).exists) return [409, { error: 'This reference is already on record. Contact the organisers if you need help.' }];
    tx.create(claim, { registrationId: record.id });
    tx.update(record, { transactionReference: reference, status: 'pending_verification', paymentReportedAt: FieldValue.serverTimestamp() });
    return [200, receipt({ ...registration, status: 'pending_verification' })];
  });
}

export async function handleRegistration(req, res) {
  res.set('Cache-Control', 'no-store');
  if (req.get('X-Registration-Test-Mode') === 'required' && !demo) {
    return res.status(403).json({ error: 'The selected registration backend is not in test mode.' });
  }
  try {
    if (req.method === 'GET' && req.query.operation === 'config') {
      return res.json(publicPayment((await db.doc('publicConfig/payment').get()).data()));
    }
    if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
    if (!req.is('application/json')) return res.status(415).json({ error: 'Use JSON.' });
    if (req.rawBody?.length > 20000) return res.status(413).json({ error: 'Request too large.' });
    const key = req.get('X-Registration-Key');
    if (!/^[a-f0-9]{64}$/.test(key || '')) return res.status(400).json({ error: 'Invalid registration key.' });
    let result;
    switch (req.query.operation) {
      case 'create': result = await register(key, req.body ?? {}); break;
      case 'payment': result = await recordPayment(key, req.body); break;
      case 'status': result = await status(key); break;
      default: return res.status(404).json({ error: 'Unknown registration action.' });
    }
    return res.status(result[0]).json(result[1]);
  } catch {
    // Keep participant data and payment references out of logs and error responses.
    return res.status(503).json({ error: 'Registration service is temporarily unavailable. Please try again.' });
  }
}
