import { writeFile, realpath } from 'node:fs/promises';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const columns = [
  'Registration reference', 'Team name', 'Track', 'Team size', 'Member number',
  'Full name', 'Phone number', 'Email address', 'College or institution', 'Year of study',
  'Degree', 'Branch or department', 'Team total (INR)', 'UTR ID', 'Payment status',
  'Registered at (UTC)', 'Payment reported at (UTC)',
];

function csvCell(value) {
  const text = String(value ?? '');
  // Spreadsheet apps may otherwise interpret participant-supplied text as a formula.
  const safe = /^[\u0000-\u0020\u007f\uFEFF]*[=+\-@]|^[\t\r\n]/.test(text) ? "'" + text : text;
  return '"' + safe.replaceAll('"', '""') + '"';
}

const date = (timestamp) => timestamp?.toDate().toISOString();

async function main() {
  const [projectId, destination] = process.argv.slice(2);
  if (!projectId || !destination || !/^[a-z][a-z0-9-]{4,29}$/.test(projectId)) {
    throw new Error('Usage: node functions/export-registrations.mjs <firebase-project-id> <output.csv>');
  }
  const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
  const output = resolve(destination);
  const resolvedOutput = join(await realpath(dirname(output)), basename(output));
  const relativeOutput = relative(root, resolvedOutput);
  if (!isAbsolute(relativeOutput) && !relativeOutput.startsWith('..' + sep)) {
    throw new Error('Save the registration export outside the site checkout.');
  }

  initializeApp({ projectId });
  const snapshot = await getFirestore().collection('registrations').get();
  const rows = [columns];
  for (const doc of snapshot.docs) {
    const record = doc.data();
    for (const [index, member] of (record.members || []).entries()) {
      rows.push([
        record.reference, record.teamName, record.track, record.teamSize, index + 1,
        member.name, member.phone, member.email, member.institution, member.year,
        member.degree === 'Other' ? member.degreeOther : member.degree, member.department,
        record.amount, record.transactionReference, record.status,
        date(record.createdAt), date(record.paymentReportedAt),
      ]);
    }
  }
  const csv = rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
  await writeFile(resolvedOutput, csv, { flag: 'wx', mode: 0o600 });
  console.log(`Exported ${rows.length - 1} member rows from ${snapshot.size} registrations.`);
}

main().catch((error) => {
  console.error(error.code ? `Registration export failed (${error.code}).` : error.message);
  process.exitCode = 1;
});
