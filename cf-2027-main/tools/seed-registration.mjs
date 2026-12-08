const url = 'http://127.0.0.1:8180/v1/projects/demo-cyberfest-2027/databases/(default)/documents/publicConfig/payment';
const response = await fetch(url, {
  method: 'PATCH',
  headers: { authorization: 'Bearer owner', 'content-type': 'application/json' },
  body: JSON.stringify({
    fields: {
      enabled: { booleanValue: true },
      qrImageUrl: { stringValue: '/assets/registration-test-qr.svg' },
      payeeName: { stringValue: 'CyberFest emulator' },
    },
  }),
});
if (!response.ok) throw new Error('Could not seed the local Firestore emulator: ' + await response.text());
console.log('Local test payment configuration is ready.');
