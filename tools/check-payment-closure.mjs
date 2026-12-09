// Run with firebase emulators:exec --project demo-cyberfest-payment-test --only firestore,functions.
import assert from 'node:assert/strict';
import { randomBytes, randomInt } from 'node:crypto';

const project = 'demo-cyberfest-payment-test';
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8180', 'Run inside the local Firestore emulator.');
const configUrl = 'http://127.0.0.1:8180/v1/projects/' + project + '/databases/(default)/documents/publicConfig/payment';
const functionUrl = 'http://127.0.0.1:5501/' + project + '/asia-south1/registration';
const fixture = {
  track: 'ctf', teamSize: 1, teamName: 'Payment fixture',
  members: [{ name: 'Test Lead', email: 'lead@example.test', phone: '0000000000',
    institution: 'Test College', year: '1', degree: 'B.Tech', department: 'Computing' }],
};
const key = randomBytes(32).toString('hex');
const payment = { transactionReference: String(randomInt(0, 1e12)).padStart(12, '0') };

async function setOpen(enabled) {
  const response = await fetch(configUrl, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' },
    body: JSON.stringify({ fields: {
      enabled: { booleanValue: enabled },
      payeeName: { stringValue: 'Emulator test' },
      qrImageUrl: { stringValue: '/assets/registration-test-qr.svg' },
    } }),
  });
  assert.equal(response.status, 200, 'Local payment configuration');
}

async function submit(operation, body, expectedStatus) {
  const response = await fetch(functionUrl + '?operation=' + operation, {
    method: 'POST', signal: AbortSignal.timeout(45000),
    headers: { 'Content-Type': 'application/json', 'X-Registration-Key': key },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, expectedStatus, operation + ': ' + JSON.stringify(data));
  return data;
}

await setOpen(true);
const draft = await submit('create', fixture, 201);
assert.equal(draft.status, 'awaiting_payment');
assert.equal(draft.amount, 500);

await setOpen(false);
assert.equal((await submit('payment', payment, 409)).code, 'payment_closed');
assert.deepEqual(await submit('status', {}, 200), draft);

await setOpen(true);
const receipt = await submit('payment', payment, 200);
assert.equal(receipt.status, 'pending_verification');
assert.equal(receipt.reference, draft.reference);
await setOpen(false);
assert.deepEqual(await submit('payment', payment, 200), receipt);
console.log('Passed: closing blocks a new payment, reopening accepts it, and an accepted retry returns the same receipt after closure.');
