// ---- store: created when the bundle loads, so every component can read it in its constructor ----
const HUNT = (function () {
  if (window.CFHunt) return window.CFHunt;
  const KEY = 'cf27.hunt';
  // Light obfuscation only: h = FNV-1a of the normalised inner text, e = the inner text XOR-coded for display
  // (regenerate with tools/agents/hunt/encode.mjs). The point is that a text search of the bundle finds no flags.
  const F = [
    { id: 'web', cat: 'Web security', h: '8gyyfa', e: '3a362a3c2h2c1w28243g1s1z2z263j3i2j372e2t3h1s', where: '', via: 'term', goLabel: 'Open the terminal',
      clue: 'Read what the browser was sent, not what it drew.',
      hints: ['Every page arrives as text, and browsers will show it to you. Try View page source, or Ctrl + U.', 'On a phone, open the conclave terminal and type curl. Read the first lines it prints.'] },
    { id: 'crypto', cat: 'Cryptography', h: 'c46may', e: '353b233h3j2b371z3a3f203d2w', where: 'ctf', to: 'ctf-warmup', goLabel: 'Take me there',
      clue: 'An intercepted string is waiting in the CTF warm-up.',
      hints: ['The two = signs at the end are padding. That points to one very common way of encoding text.', 'It is Base64. Any Base64 decoder will turn it back into the flag.'] },
    { id: 'net', cat: 'Network security', h: '1303h47', e: '3535213927281w2e1t3c3f2y342b321w', where: 'ctf', to: 'ctf-net', goLabel: 'Take me there',
      clue: 'One node in the CTF network answers, but only to traffic that arrives the right way.',
      hints: ['Tap a node in the network beside the CTF heading. The label under the frame reads back what it said.', 'The blue route has three hops. Probe them in order, starting at the left edge, then probe the node marked FLAG.'] },
    { id: 'rev', cat: 'Reverse engineering', h: '1dcu9v3', e: '2t3f2b3g2a2c3i3h2l391t1z37213h2023', where: '', via: 'term', goLabel: 'Open the terminal',
      clue: 'A small program in the conclave terminal wants a passphrase. Its source is next to it.',
      hints: ['In the terminal, type ls, then cat gate.c. Read what the check compares, and in which order.', 'The check walks your input backwards against a fixed string. Write that string backwards and give it to ./gate.'] },
    { id: 'forensics', cat: 'Digital forensics', h: '1upwack', e: '2q341t3g2a3c3322241u2b35351t', where: 'top', to: 'top', goLabel: 'Take me there',
      clue: 'Evidence hides under things. Something is printed where the emblem rests.',
      hints: ['At the very top of the page the emblem reacts to touch. A tap is not enough.', 'Press and hold beside the emblem until the wings open, and read the small print in the middle.'] },
    { id: 'osint', cat: 'OSINT', h: '16a6sap', e: '0y1a0l150n0i', where: '', note: 'No single place. It is already public.',
      clue: 'The flag is the six digits that get post delivered to the venue.',
      hints: ['Nothing is hidden for this one. The answer is printed on this page, more than once.', 'Find the venue’s address. In India, the number at the end of an address is its PIN code.'] }
  ];
  const byId = {}; F.forEach((f) => { byId[f.id] = f; });
  const hash = (s) => { let h = 0x811c9dc5; s = 'cf27/' + s; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(36); };
  const dec = (e) => { let o = ''; for (let i = 0; i * 2 < e.length; i++) o += String.fromCharCode(parseInt(e.substr(i * 2, 2), 36) ^ (23 + (i * 7) % 19)); return o; };
  // case-insensitive, whitespace ignored, the flag{} wrapper optional
  const norm = (t) => { const s = String(t == null ? '' : t).toLowerCase().replace(/\s+/g, ''); const m = /^flag\{(.*)\}$/.exec(s); return m ? m[1] : s; };
  let found = {};
  try { const raw = JSON.parse(window.localStorage.getItem(KEY) || 'null'); if (raw && Array.isArray(raw.f)) raw.f.forEach((id) => { if (byId[id]) found[id] = true; }); } catch (e) { found = {}; }
  const save = () => { try { window.localStorage.setItem(KEY, JSON.stringify({ v: 1, f: F.filter((f) => found[f.id]).map((f) => f.id) })); } catch (e) { /* private mode: progress lasts for this visit */ } };
  const count = () => F.filter((f) => found[f.id]).length;
  const emit = (name, detail) => { try { window.dispatchEvent(new CustomEvent(name, { detail: detail })); } catch (e) { /* old browsers: no events, state still updates */ } };
  const api = {
    total: F.length,
    list: () => F.map((f) => ({ id: f.id, cat: f.cat, clue: f.clue, hints: f.hints.slice(), where: f.where, found: !!found[f.id] })),
    meta: (id) => byId[id] || null,
    count: count,
    has: (id) => !!found[id],
    // the flag text, for the places that legitimately print it once it has been earned (a probe readout, the board)
    flag: (id) => (byId[id] ? 'flag{' + dec(byId[id].e) + '}' : ''),
    capture: (id) => {
      if (!byId[id]) return { ok: false, id: '', already: false };
      if (found[id]) return { ok: true, id: id, already: true };
      found[id] = true; save();
      emit('cf-hunt', { type: 'capture', id: id, count: count(), total: F.length });
      return { ok: true, id: id, already: false };
    },
    submit: (text) => {
      const v = norm(text); if (!v) return { ok: false, id: '', already: false };
      const h = hash(v); let hit = null; F.forEach((f) => { if (f.h === h) hit = f; });
      return hit ? api.capture(hit.id) : { ok: false, id: '', already: false };
    },
    reset: () => { found = {}; save(); emit('cf-hunt', { type: 'reset', id: '', count: 0, total: F.length }); },
    open: (id) => emit('cf-hunt-open', { id: id || '' }),
    close: () => emit('cf-hunt-close', {}),
    isOpen: () => false
  };
  window.CFHunt = api;
  return api;
})();

class Component extends DCLogic {
  constructor(...args) {
    super(...args);
    this.state = { open: false, input: '', msg: '', kind: '', hints: {}, confirm: false, mo: null, v: 0 };
    this.queue = []; this.anims = []; this.prevFocus = null;
    this.setPanel = (el) => { this.panelEl = el; };
    this.setTitle = (el) => { this.titleEl = el; };
    this.setScroll = (el) => { this.scrollEl = el; };
    this.setInput = (el) => { this.inputEl = el; };
    this.setLive = (el) => { this.liveEl = el; };
    this.setMo = (el) => { this.moEl = el; };
    this.close = () => this.doClose();
    this.onInput = (e) => this.setState({ input: e.target.value, kind: this.state.kind === 'bad' ? '' : this.state.kind });
    this.onSubmit = (e) => { e.preventDefault(); this.submit(); };
    this.onPanelKey = (e) => this.panelKey(e);
    this.onKey = (e) => { if (this.state.open && e.key === 'Escape') { e.preventDefault(); this.doClose(); } };
    this.onFocusIn = (e) => { if (this.state.open && this.panelEl && !this.panelEl.contains(e.target) && this.titleEl) this.titleEl.focus(); };
    this.onOpenEv = (e) => this.doOpen(e && e.detail ? e.detail.id : '');
    this.onCloseEv = () => this.doClose();
    this.onHunt = (e) => this.huntEvent((e && e.detail) || {});
    this.toBadge = (e) => { const el = document.getElementById('badge'); if (!el) return; e.preventDefault(); this.doClose(() => { const r = el.getBoundingClientRect(); window.scrollTo({ top: Math.max(0, r.top + window.pageYOffset - 84), behavior: this.reduced() ? 'auto' : 'smooth' }); }, true); };
    this.reset = () => {
      if (!this.state.confirm) { this.setState({ confirm: true }); clearTimeout(this.confirmT); this.confirmT = setTimeout(() => this.setState({ confirm: false }), 5000); return; }
      clearTimeout(this.confirmT); HUNT.reset();
    };
    this.rowFns = {};
    HUNT.list().forEach((f) => {
      this.rowFns[f.id] = {
        go: () => this.go(f.id),
        hint: () => { const h = Object.assign({}, this.state.hints); h[f.id] = Math.min(2, (h[f.id] || 0) + 1); this.setState({ hints: h }); }
      };
    });
    HUNT.isOpen = () => !!this.state.open;
  }

  componentDidMount() {
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('cf-hunt-open', this.onOpenEv);
    window.addEventListener('cf-hunt-close', this.onCloseEv);
    window.addEventListener('cf-hunt', this.onHunt);
    document.addEventListener('focusin', this.onFocusIn);
  }
  componentWillUnmount() {
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('cf-hunt-open', this.onOpenEv);
    window.removeEventListener('cf-hunt-close', this.onCloseEv);
    window.removeEventListener('cf-hunt', this.onHunt);
    document.removeEventListener('focusin', this.onFocusIn);
    clearTimeout(this.confirmT); clearTimeout(this.liveT); clearTimeout(this.moT); clearTimeout(this.tickT);
    this.stopAnims(); HUNT.isOpen = () => false;
  }

  reduced() { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
  ui(open) { try { window.dispatchEvent(new CustomEvent('cf-hunt-ui', { detail: { open: open } })); } catch (e) { /* no listeners */ } }
  tick() { try { window.dispatchEvent(new CustomEvent('cf-hunt-tick', { detail: { count: HUNT.count(), total: HUNT.total } })); } catch (e) { /* no listeners */ } }

  doOpen(id) {
    if (this.state.open) { this.focusRow(id); return; }
    this.prevFocus = document.activeElement;
    this.setState({ open: true, input: '', msg: '', kind: '', confirm: false }, () => {
      this.ui(true);
      if (id) this.focusRow(id); else if (this.titleEl) this.titleEl.focus();
    });
  }
  focusRow(id) {
    const row = id && this.panelEl ? this.panelEl.querySelector('[data-cfh-row="' + id + '"]') : null;
    if (!row) { if (this.titleEl) this.titleEl.focus(); return; }
    const b = row.querySelector('button'); const t = b || this.titleEl;
    try { row.scrollIntoView({ block: 'center' }); } catch (e) { /* older engines */ }
    if (t) { try { t.focus({ preventScroll: true }); } catch (e) { t.focus(); } }
  }
  // after: runs once the page is interactive again. keepFocus: the caller is navigating, so do not pull focus back.
  doClose(after, keepFocus) {
    if (!this.state.open) { if (after) after(); return; }
    this.ui(false);
    this.setState({ open: false, confirm: false }, () => {
      const p = this.prevFocus; this.prevFocus = null;
      if (!keepFocus && p && p !== document.body && document.contains(p) && p.focus) { try { p.focus({ preventScroll: true }); } catch (e) { p.focus(); } }
      if (after) after();
    });
  }
  go(id) {
    const f = HUNT.meta(id); if (!f) return;
    const smooth = this.reduced() ? 'auto' : 'smooth';
    this.doClose(() => {
      if (f.via === 'term') { setTimeout(() => { try { window.dispatchEvent(new Event('cf-term')); } catch (e) { /* no terminal */ } }, 40); return; }
      if (f.to === 'top') { window.scrollTo({ top: 0, behavior: smooth }); return; }
      const el = document.getElementById(f.to); if (!el) return;
      const r = el.getBoundingClientRect(), vh = window.innerHeight || 800;
      const top = r.top + window.pageYOffset - Math.max(84, (vh - r.height) / 2);
      window.scrollTo({ top: Math.max(0, top), behavior: smooth });
    });
  }
  submit() {
    const raw = this.state.input;
    if (!String(raw).trim()) { this.setState({ msg: 'Type the flag you found, then submit.', kind: 'bad' }); return; }
    const r = HUNT.submit(raw);
    if (!r.ok) { this.setState({ msg: 'Not a flag on this page. Check the spelling and try again.', kind: 'bad' }); return; }
    const f = HUNT.meta(r.id);
    if (r.already) { this.setState({ msg: f.cat + ' is already captured.', kind: '' }); return; }
    this.setState({ input: '', msg: 'Captured: ' + f.cat + '.', kind: 'ok' });
  }
  huntEvent(d) {
    if (d.type === 'reset') { this.setState({ hints: {}, msg: 'Progress cleared.', kind: '', confirm: false, input: '', v: this.state.v + 1 }); this.tick(); return; }
    if (d.type !== 'capture') return;
    const f = HUNT.meta(d.id); if (!f) return;
    this.setState({ v: this.state.v + 1 });
    const n = d.count, all = n >= HUNT.total;
    if (this.liveEl) { this.liveEl.textContent = 'Practice flag captured: ' + f.cat + '. ' + n + ' of ' + HUNT.total + (all ? '. All six found.' : '.'); clearTimeout(this.liveT); this.liveT = setTimeout(() => { if (this.liveEl) this.liveEl.textContent = ''; }, 6000); }
    this.queue.push({ text: HUNT.flag(d.id), cap: 'Captured · ' + f.cat + ' · ' + n + ' of ' + HUNT.total });
    if (!this.state.mo) this.nextMoment();
  }

  // ---- capture moment ----
  stopAnims() { this.anims.forEach((a) => { try { a.cancel(); } catch (e) { /* already finished */ } }); this.anims = []; }
  nextMoment() {
    const m = this.queue.shift();
    if (!m) { this.setState({ mo: null }); return; }
    this.setState({ mo: m }, () => this.playMoment());
  }
  playMoment() {
    const root = this.moEl; if (!root) { this.tick(); this.nextMoment(); return; }
    const q = (s) => root.querySelector(s);
    const word = q('.cfh-mo-word'), ghost = q('.cfh-mo-ghost'), vw = window.innerWidth || 390;
    // size the word to the viewport: measured, not guessed, so the longest flag still fits a 360px phone
    root.style.setProperty('--fs', '100px');
    const w100 = (ghost && ghost.offsetWidth) || 1200;
    const fs = Math.max(18, Math.min(vw >= 700 ? 84 : 44, Math.floor(((vw - (vw >= 700 ? 160 : 40)) * 100) / w100)));
    root.style.setProperty('--fs', fs + 'px');
    root.style.setProperty('--bh', Math.round(fs + 30 + 2 * Math.max(26, fs * 0.6)) + 'px');
    root.style.setProperty('--gy', Math.round(-(fs + 30) / 2 + fs * 0.46) + 'px');
    const done = () => { this.stopAnims(); this.nextMoment(); };
    clearTimeout(this.moT); clearTimeout(this.tickT);
    if (this.reduced() || !word || !word.animate) {
      // reduced motion: a still band, in register and filled, then gone
      this.tick(); this.moT = setTimeout(done, 1500); return;
    }
    const E = 'cubic-bezier(.16,1,.3,1)', T = 1700;
    const A = (el, frames, delay, dur, easing, fill) => { if (!el) return; try { this.anims.push(el.animate(frames, { delay: delay, duration: dur, easing: easing || E, fill: fill || 'both' })); } catch (e) { /* decorative only */ } };
    const band = q('.cfh-mo-band'), guide = q('.cfh-mo-guide'), inn = q('.cfh-mo-in'), top = q('.cfh-mo-t'), bot = q('.cfh-mo-u'), fill = q('.cfh-mo-f'), cap = q('.cfh-mo-cap');
    // where it resolves: the visible flag counter (header), else straight up
    let dx = 0, dy = -(window.innerHeight || 800) * 0.4;
    const cs = document.querySelectorAll('[data-cfh-counter]'); let ctr = null;
    cs.forEach((c) => { if (!ctr && c.offsetParent !== null) ctr = c; });
    if (ctr && inn) { const a = ctr.getBoundingClientRect(), b = inn.getBoundingClientRect(); dx = a.left + a.width / 2 - (b.left + b.width / 2); dy = a.top + a.height / 2 - (b.top + b.height / 2); }
    A(guide, [{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], 0, 300);
    A(band, [{ transform: 'scaleY(0)', opacity: 0 }, { transform: 'scaleY(1)', opacity: 1 }], 80, 260);
    A(top, [{ opacity: 0, transform: 'translate(0.62em,-0.07em)' }, { opacity: 1, offset: 0.25 }, { opacity: 1, transform: 'translate(-0.025em,0)', offset: 0.78 }, { opacity: 1, transform: 'none' }], 200, 620);
    A(bot, [{ opacity: 0, transform: 'translate(-0.44em,0.08em)' }, { opacity: 1, offset: 0.25 }, { opacity: 1, transform: 'translate(0.02em,0)', offset: 0.78 }, { opacity: 1, transform: 'none' }], 270, 620);
    A(fill, [{ clipPath: 'inset(110% -5% -30% -5%)' }, { clipPath: 'inset(-20% -5% -30% -5%)' }], 820, 300, 'cubic-bezier(.33,1,.68,1)');
    A(top, [{ opacity: 1 }, { opacity: 0 }], 1020, 160, 'linear', 'forwards');
    A(bot, [{ opacity: 1 }, { opacity: 0 }], 1020, 160, 'linear', 'forwards');
    A(cap, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], 760, 300);
    A(inn, [{ transform: 'none', opacity: 1 }, { opacity: 1, offset: 0.55 }, { transform: 'translate(' + dx.toFixed(0) + 'px,' + dy.toFixed(0) + 'px) scale(0.14)', opacity: 0 }], 1300, 380, 'cubic-bezier(.5,0,.8,.35)', 'forwards');
    A(guide, [{ clipPath: 'inset(0 0 0 0)' }, { clipPath: 'inset(0 0 0 100%)' }], 1330, 340, 'cubic-bezier(.5,0,.8,.35)', 'forwards');
    A(band, [{ transform: 'scaleY(1)', opacity: 1 }, { transform: 'scaleY(0)', opacity: 0 }], 1400, 260, 'cubic-bezier(.5,0,.8,.35)', 'forwards');
    this.tickT = setTimeout(() => this.tick(), 1600);
    this.moT = setTimeout(done, T);
  }

  panelKey(e) {
    if (e.defaultPrevented || e.key !== 'Tab' || !this.panelEl) return;
    const f = Array.prototype.filter.call(this.panelEl.querySelectorAll('button,a[href],input'), (el) => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1], a = document.activeElement, inside = this.panelEl.contains(a) && a !== this.titleEl;
    if (e.shiftKey && (a === first || !inside)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (a === last || !inside)) { e.preventDefault(); first.focus(); }
  }

  renderVals() {
    const st = this.state, list = HUNT.list(), n = HUNT.count(), all = n >= HUNT.total;
    const rows = list.map((f, i) => {
      const m = HUNT.meta(f.id), hn = st.hints[f.id] || 0, fn = this.rowFns[f.id];
      return {
        id: f.id, n: '0' + (i + 1), cat: f.cat, clue: f.clue, found: f.found, todo: !f.found, cls: f.found ? 'is-found' : '', mk: f.found ? 'is-on' : '',
        flag: f.found ? HUNT.flag(f.id) : '', goLabel: m.goLabel || '', note: m.note || '', go: fn.go, hint: fn.hint,
        hints: f.hints.slice(0, hn).map((t, k) => ({ n: 'Hint ' + (k + 1), t: t })), more: hn < 2,
        hintLabel: hn ? 'Another hint' : 'Hint', hintAria: (hn ? 'Another hint for ' : 'Hint for ') + f.cat
      };
    });
    const mo = st.mo;
    return {
      open: st.open, close: this.close, setPanel: this.setPanel, setTitle: this.setTitle, setScroll: this.setScroll, setInput: this.setInput, setLive: this.setLive, setMo: this.setMo,
      onPanelKey: this.onPanelKey, onSubmit: this.onSubmit, onInput: this.onInput, toBadge: this.toBadge, reset: this.reset,
      title: all ? 'All six, found.' : 'Practice flags',
      lede: all
        ? 'You read the source, decoded a string, followed a route, reversed a check, looked under something and used what was already public. That is the shape of a CTF. These six were practice; the 2027 challenge set will be published before the competition opens.'
        : 'Six small flags are hidden in this page, one for each CTF focus area. Each is found the way that area works. Practice only: not part of the 2027 competition, no points, no prizes.',
      count: String(n), all: all, some: !all, tallyCls: all ? 'is-all' : '', tallyAria: n + ' of 6 captured',
      rows: rows, input: st.input, msg: st.msg, msgCls: st.kind === 'ok' ? 'is-ok' : st.kind === 'bad' ? 'is-bad' : '', inCls: st.kind === 'bad' ? 'is-bad' : '',
      resetLabel: st.confirm ? 'Clear all six? Press again to confirm' : 'Reset progress',
      moCls: mo ? ('is-on' + (this.reduced() ? ' is-still' : '')) : '', moText: mo ? mo.text : '', moCap: mo ? mo.cap : ''
    };
  }
}
