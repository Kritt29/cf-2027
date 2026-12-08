import { degrees, feePerMember, isPaymentUtr, paymentUtrError, paymentUtrLength, memberPhonePattern, tracks, validateRegistration, years } from './rules.js';

const form = document.querySelector('#registration-form');
const content = document.querySelector('#step-content');
const notice = document.querySelector('#notice');
const actions = document.querySelector('#actions');
const steps = [...document.querySelectorAll('.steps li')];
const progress = document.querySelector('.progress');
const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

// Only the random submission key is kept in the browser, so a team can return after a reload or a
// payment app. Participant details and payment references stay in memory and on the server.
const KEY_NAME = 'cf27.registrationKey';
const newKey = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (n) => n.toString(16).padStart(2, '0')).join('');
const storage = {
  get() { try { const v = localStorage.getItem(KEY_NAME); return /^[a-f0-9]{64}$/.test(v || '') ? v : null; } catch { return null; } },
  set(v) { try { localStorage.setItem(KEY_NAME, v); } catch { /* Private mode: recovery is limited to this tab. */ } },
  clear() { try { localStorage.removeItem(KEY_NAME); } catch { /* ignore */ } },
};

const state = { step: 0, track: '', teamName: '', teamSize: 0, members: [], key: storage.get() || newKey(), receipt: null, config: null, transactionReference: '' };
let busy = false;

function element(tag, options = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(options)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

function button(label, className, click, arrow = false) {
  const control = element('button', { class: className, type: click ? 'button' : 'submit' }, label);
  if (arrow) control.append(element('span', { class: 'arrow', 'aria-hidden': 'true' }, '→'));
  if (click) control.addEventListener('click', click);
  return control;
}

function message(text = '') {
  notice.textContent = text;
  notice.hidden = !text;
}

function field(parent, { name, label, value = '', type = 'text', choices, max, change, autocomplete, inputmode, pattern, hint }) {
  const box = element('div', { class: 'field' });
  const attrs = { id: name, name, required: '', 'aria-describedby': `${name}-error${hint ? ` ${name}-hint` : ''}` };
  if (autocomplete) attrs.autocomplete = autocomplete;
  if (inputmode) attrs.inputmode = inputmode;
  if (pattern) attrs.pattern = pattern;
  const control = choices ? element('select', attrs, element('option', { value: '' }, 'Select')) : element('input', { ...attrs, type });
  if (max) control.maxLength = max;
  if (choices) for (const option of choices) control.append(element('option', { value: option }, option));
  control.value = value ?? '';
  const error = element('span', { class: 'field-error', id: `${name}-error`, hidden: '' });
  control.addEventListener(choices ? 'change' : 'input', () => {
    control.removeAttribute('aria-invalid');
    error.hidden = true;
    change?.(control.value);
  });
  box.append(element('label', { for: name }, label));
  box.append(control);
  if (hint) box.append(element('span', { class: 'hint', id: `${name}-hint` }, hint));
  box.append(error);
  parent.append(box);
  return box;
}

function validationErrors(errors) {
  let first;
  for (const [name, detail] of Object.entries(errors)) {
    const control = document.getElementById(name);
    const error = document.getElementById(`${name}-error`);
    if (!control || !error) continue;
    control.setAttribute('aria-invalid', 'true');
    error.textContent = detail;
    error.hidden = false;
    first ||= control;
  }
  first?.focus();
  return Boolean(first);
}

function pickTrack(view) {
  view.append(element('p', { class: 'lead' }, 'Pick the competition your team is entering. Team size includes the team lead.'));
  const list = element('div', { class: 'tracks' });
  const options = [['ctf', 'Capture The Flag', 'Solve security challenges and capture hidden flags.', '1–3'], ['hackathon', 'Hackathon', 'Build a working prototype for a security problem.', '3–5']];
  for (const [id, name, description, size] of options) {
    const option = button('', 'track', () => {
      if (state.track !== id) {
        state.track = id;
        state.teamSize = tracks[id].min;
      }
      go(1);
    });
    option.setAttribute('aria-pressed', String(state.track === id));
    option.setAttribute('aria-label', `${name}, ${size} members per team`);
    option.append(element('strong', {}, name), element('span', { class: 'desc' }, description),
      element('span', { class: 'size' }, element('b', {}, size), 'members per team'), element('span', { class: 'go', 'aria-hidden': 'true' }, '→'));
    list.append(option);
  }
  view.append(list);
}

function team(view) {
  const limits = tracks[state.track];
  view.append(element('p', { class: 'lead' }, `${limits.name} · ${limits.min}–${limits.max} members including the team lead.`));
  const grid = element('div', { class: 'field-grid' });
  field(grid, { name: 'teamName', label: 'Team name', max: 80, value: state.teamName, autocomplete: 'off', hint: 'At least 3 characters.', change: (v) => { state.teamName = v; } });
  field(grid, { name: 'teamSize', label: 'Team size', choices: Array.from({ length: limits.max - limits.min + 1 }, (_, i) => String(limits.min + i)), value: String(state.teamSize), change: (v) => { state.teamSize = Number(v); } });
  view.append(grid);
}

function memberForms(view) {
  view.append(element('p', { class: 'lead' }, 'Member 1 is the team lead. Use a different email address for each member.'));
  for (let i = 0; i < state.teamSize; i++) {
    const member = state.members[i] ||= {};
    const fields = element('div', { class: 'field-grid' });
    const legend = element('legend', {}, `Member ${String(i + 1).padStart(2, '0')}`);
    if (i === 0) legend.append(element('b', {}, ' · Team lead'));
    const group = element('fieldset', { class: 'member' }, legend, fields);
    const add = (name, label, extra = {}) => field(fields, { ...extra, name: `member-${i}-${name}`, label, value: member[name], change: (v) => { member[name] = v; extra.change?.(v); } });
    add('name', 'Full name', { max: 120, autocomplete: i === 0 ? 'name' : 'off' });
    add('email', 'Email address', { type: 'email', max: 254, autocomplete: i === 0 ? 'email' : 'off', inputmode: 'email' });
    add('phone', 'Phone number', {
      type: 'tel',
      autocomplete: i === 0 ? 'tel-national' : 'off',
      inputmode: 'numeric',
      pattern: memberPhonePattern,
      hint: 'Enter 10 digits without the country code.',
    });
    add('institution', 'College or institution', { max: 120, autocomplete: i === 0 ? 'organization' : 'off' });
    add('year', 'Year of study', { choices: years });
    let other;
    const degree = add('degree', 'Degree', { choices: degrees, change: (v) => {
      other.hidden = v !== 'Other';
      if (other.hidden) { member.degreeOther = ''; other.querySelector('input').value = ''; }
    } });
    other = add('degreeOther', 'Your degree', { max: 80 });
    other.hidden = degree.querySelector('select').value !== 'Other';
    add('department', 'Branch or department', { max: 120 });
    view.append(group);
  }
}

function facts(view, data) {
  const list = element('dl', { class: 'review' });
  for (const [name, value, cls = ''] of data) list.append(element('div', { class: cls }, element('dt', {}, name), element('dd', {}, value)));
  view.append(list);
}

function payment(view) {
  const { receipt, config } = state;
  const awaiting = receipt.status === 'awaiting_payment';
  view.append(element('p', { class: 'status' }, awaiting ? 'Awaiting payment' : 'Payment pending verification'));
  facts(view, awaiting ? [['Registration reference', receipt.reference, 'ref']] : [['Registration reference', receipt.reference, 'ref'], ['Team total', rupees.format(receipt.amount), 'total']]);
  if (!awaiting) {
    view.append(element('p', { class: 'lead', style: 'margin-top:20px' }, 'Keep this registration reference. The organisers will check your payment and confirm your team by email.'));
    return;
  }
  if (!config?.open) {
    view.append(element('p', { class: 'lead', style: 'margin-top:20px' }, 'Payment is unavailable right now. Refresh the payment details or contact the organisers.'));
    return;
  }
  const pay = element('div', { class: 'pay' });
  const frame = element('div', { class: 'qr-frame' });
  const image = element('img', { class: 'qr', src: config.qrImageUrl, width: '232', height: '232', alt: `Payment QR for ${config.payee}` });
  image.addEventListener('error', () => message('The payment QR could not load. Refresh the payment details.'));
  frame.append(image, element('a', { class: 'qr-link', href: config.qrImageUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Open the QR to save it ↗'));
  const copy = element('div', { class: 'pay-copy' });
  if (config.demo) copy.append(element('p', { class: 'test' }, 'Test QR · Do not pay'));
  copy.append(element('p', { class: 'amount' }, rupees.format(receipt.amount)),
    element('p', {}, `Pay this amount to ${config.payee} in one transaction.`),
    element('p', { class: 'hint' }, 'After paying, return here to submit your payment reference.'));
  field(copy, {
    name: 'transactionReference',
    label: 'Transaction reference (UTR ID)',
    hint: 'Enter exactly 12 digits from your payment app.',
    inputmode: 'numeric',
    max: paymentUtrLength,
    value: state.transactionReference,
    autocomplete: 'off',
    change: (value) => { state.transactionReference = value; },
  });
  pay.append(frame, copy);
  view.append(pay);
}

function go(step, focus = true) {
  state.step = step;
  const pending = state.receipt && state.receipt.status !== 'awaiting_payment';
  const labels = ['Choose a track', 'Set up your team', 'Member details', 'Review your team', pending ? 'Registration received' : 'Pay for your team'];
  const heading = element('h2', { tabindex: '-1' }, labels[step]);
  steps.forEach((item, i) => {
    if (i === step) item.setAttribute('aria-current', 'step'); else item.removeAttribute('aria-current');
    item.classList.toggle('done', i < step || (pending && i === step));
  });
  progress.style.setProperty('--p', String(pending ? 1 : step / 4));
  message();
  const view = element('div', { class: 'view' }, heading);
  actions.replaceChildren();
  if (step === 0) pickTrack(view);
  if (step === 1) team(view);
  if (step === 2) memberForms(view);
  if (step === 3) {
    const roster = state.members.slice(0, state.teamSize).map((member, i) => [i === 0 ? 'Team lead' : `Member ${i + 1}`, (member.name || '').trim()]);
    view.append(element('p', { class: 'lead' }, 'Check your team before you register. The total is confirmed by the server on the next step.'));
    facts(view, [['Track', tracks[state.track].name], ['Team name', state.teamName.trim()], ...roster, ['Total', rupees.format(state.teamSize * feePerMember), 'total']]);
  }
  if (step === 4) payment(view);
  const end = element('div', { class: 'end' });
  if (step > 0 && step < 4) {
    actions.append(button('Back', 'action secondary', () => go(step - 1)));
    end.append(button(step === 3 ? 'Register team' : 'Continue', 'action', null, true));
  }
  if (step === 4) {
    if (state.receipt.status === 'awaiting_payment') {
      actions.append(button('Refresh payment details', 'action secondary', () => run(refresh)));
      if (state.config?.open) end.append(button('Submit payment reference', 'action', null, true));
    } else {
      actions.append(button('Register another team', 'action link', startOver));
    }
  }
  if (end.childElementCount) actions.append(end);
  content.replaceChildren(view);
  if (focus) heading.focus();
}

function startOver() {
  if (!window.confirm(`Start a new registration? Note your reference ${state.receipt?.reference || ''} first. This page will no longer show it.`)) return;
  storage.clear();
  Object.assign(state, { step: 0, track: '', teamName: '', teamSize: 0, members: [], key: newKey(), receipt: null, transactionReference: '' });
  go(0);
}

async function request(operation, body) {
  const options = body ? { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Registration-Key': state.key }, body: JSON.stringify(body) } : {};
  const response = await fetch(`/api/registration?operation=${operation}`, { ...options, cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(20000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.error || 'Registration is temporarily unavailable. Try again.'), { fields: data.fields, status: response.status });
  return data;
}

async function refresh() {
  const [config, receipt] = await Promise.all([request('config'), request('status', {})]);
  state.config = config;
  state.receipt = receipt;
  go(4, false);
}

async function run(work) {
  if (busy) return;
  busy = true;
  message();
  const controls = [...form.querySelectorAll('button')];
  controls.forEach((control) => { control.disabled = true; });
  form.setAttribute('aria-busy', 'true');
  try { await work(); }
  catch (error) {
    if (error.fields) {
      go(error.fields.teamName || error.fields.teamSize ? 1 : 2);
      validationErrors(error.fields);
    }
    message(error.name === 'TimeoutError' || error instanceof TypeError ? 'Could not reach registration. Check your connection and try again.' : error.message);
  } finally {
    busy = false;
    form.querySelectorAll('button').forEach((control) => { control.disabled = false; });
    form.removeAttribute('aria-busy');
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  if (busy || state.step === 0) return;
  if (state.step === 4) {
    if (!state.config?.open || state.receipt.status !== 'awaiting_payment') return;
    const reference = state.transactionReference;
    if (!isPaymentUtr(reference)) {
      validationErrors({ transactionReference: paymentUtrError });
      return;
    }
    run(async () => {
      try {
        state.receipt = await request('payment', { transactionReference: reference });
      } catch (error) {
        if (error.status && error.status < 500) throw error;
        message('Checking your submission. Please don’t pay again.');
        const receipt = await request('status', {}).catch(() => null);
        if (!receipt || receipt.status === 'awaiting_payment') {
          throw new Error('We couldn’t confirm your submission. Retry with the same UTR ID. Please don’t pay again.');
        }
        state.receipt = receipt;
      }
      state.transactionReference = '';
      go(4);
    });
    return;
  }
  const { errors, value } = validateRegistration({ ...state, members: Array.from({ length: state.teamSize }, (_, i) => state.members[i]) });
  if (state.step === 1) {
    const teamErrors = Object.fromEntries(Object.entries(errors).filter(([name]) => name === 'teamName' || name === 'teamSize'));
    if (!validationErrors(teamErrors)) go(2);
  } else if (state.step === 2) {
    if (!validationErrors(errors)) go(3);
  } else {
    run(async () => {
      state.config = await request('config');
      if (!state.config.open) throw Error('Registration is not open yet.');
      // Persist the key before the request so a timeout or reload can still find this registration.
      storage.set(state.key);
      state.receipt = await request('create', value);
      // Participant details are no longer needed in this tab once the server has them.
      state.members = [];
      go(4);
    });
  }
});

// Resume a registration after a reload or a trip to a payment app.
async function resume() {
  if (!storage.get()) return go(0, false);
  content.replaceChildren(element('p', { class: 'lead' }, 'Checking for your registration…'));
  try {
    await refresh();
  } catch (error) {
    if (error.status === 404) { go(0, false); return; }
    go(0, false);
    message('We could not check your saved registration. Reload the page to try again.');
  }
}

let lastCheck = 0;
function recheck() {
  if (document.visibilityState !== 'visible' || state.step !== 4 || busy || Date.now() - lastCheck < 5000) return;
  lastCheck = Date.now();
  run(refresh);
}
document.addEventListener('visibilitychange', recheck);
window.addEventListener('pageshow', (event) => { if (event.persisted) recheck(); });

resume();
