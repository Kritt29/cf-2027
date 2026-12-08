class Component extends DCLogic {
  constructor(...args) {
    super(...args);
    this.state = { tick: 0, note: '', handle: '' };
    this.flip = {}; this.last = {};
    this.onStore = () => this.setState((s) => ({ tick: s.tick + 1 }));
    this.onHandle = (e) => this.setState({ handle: e && e.detail ? String(e.detail.handle || '').slice(0, 18) : '' });
    this.rally = () => this.share();
    this.toBadge = (e) => { const el = document.getElementById('badge'); if (!el) return; e.preventDefault(); this.scrollToEl(el); };
    this.openBoard = () => { if (window.CFHunt && window.CFHunt.open) window.CFHunt.open(); };
  }
  componentDidMount() { window.addEventListener('cf-hunt', this.onStore); window.addEventListener('cf-handle', this.onHandle); }
  componentWillUnmount() { window.removeEventListener('cf-hunt', this.onStore); window.removeEventListener('cf-handle', this.onHandle); clearTimeout(this.nt); }
  reduce() { try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  scrollToEl(el) {
    const top = el.getBoundingClientRect().top + window.scrollY - 88;
    const far = Math.abs(top - window.scrollY) > window.innerHeight * 2.2;
    if (far && !this.reduce() && window.CFShift && !window.CFShift.busy()) {
      const id = el.id;
      window.CFShift.go({ id: id, num: '', name: id === 'ctf' ? '' : 'Your turn', jump: () => window.scrollTo({ top: Math.max(0, top), behavior: 'auto' }) });
    } else window.scrollTo({ top: Math.max(0, top), behavior: this.reduce() ? 'auto' : 'smooth' });
    if (el.id !== 'badge') { const h = el.querySelector('h2, h3') || el; h.setAttribute('tabindex', '-1'); try { h.focus({ preventScroll: true }); } catch (x) {} }
  }
  read() {
    const H = window.CFHunt;
    let n = 0, total = 6;
    try { if (H) { n = H.count(); total = H.total || 6; } } catch (e) {}
    return { n: n, total: total };
  }
  say(msg) { this.setState({ note: msg }); clearTimeout(this.nt); this.nt = setTimeout(() => this.setState({ note: '' }), 6000); }
  shareText() {
    const r = this.read();
    let t = 'CyberFest 2027 is a cybersecurity conclave at CBIT, Hyderabad, with a Capture The Flag and a Hackathon.';
    if (r.n > 0) t += ' I found ' + r.n + ' of the ' + r.total + ' practice flags hidden on the site.';
    t += ' Have a look and tell me which arena you want.';
    return t;
  }
  share() {
    const url = window.location.origin + window.location.pathname;
    const text = this.shareText();
    if (navigator.share) {
      navigator.share({ title: 'CyberFest 2027', text: text, url: url }).catch(() => {});
      return;
    }
    const full = text + ' ' + url;
    const ok = () => this.say('Copied. Paste it in your team chat.');
    const fail = () => this.say('Could not copy on this device. The link is ' + url);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(full).then(ok, fail);
      else { const ta = document.createElement('textarea'); ta.value = full; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); const done = document.execCommand('copy'); document.body.removeChild(ta); done ? ok() : fail(); }
    } catch (e) { fail(); }
  }
  snap(key, v) {
    // replay the "snap into register" only when a value actually changes after mount
    if (this.last[key] !== undefined && this.last[key] !== v) this.flip[key] = (this.flip[key] || 0) + 1;
    this.last[key] = v;
    const f = this.flip[key] || 0;
    return f === 0 ? '' : f % 2 ? 'cfd-a' : 'cfd-b';
  }
  renderVals() {
    const r = this.read();
    const hasF = r.n > 0, all = r.n >= r.total;
    const fv = all ? 'All ' + r.total + ' practice flags captured' : hasF ? r.n + ' of ' + r.total + ' practice flags captured' : 'No practice flags captured yet';
    const rows = [
      { k: 'Practice flags', v: fv, on: hasF, act: all ? '' : hasF ? 'Find the rest' : 'Six are hidden in this page', arrow: ' ↗', go: this.openBoard },
    ].map((x, i) => ({
      k: x.k, v: x.v, act: x.act, arrow: x.arrow, go: x.go,
      cls: x.on ? 'cfd-on' : '', status: x.on ? 'done' : 'not yet',
      d: (0.16 + i * 0.07).toFixed(2), snap: this.snap(x.k, x.v),
    }));
    // everyone else is "to be announced"; the visitor's line fills only as far as what they did (never complete)
    const done = Math.min(r.n, r.total), of = r.total;
    const fill = (done / of * 0.86).toFixed(3);
    const you = this.state.handle ? '@' + this.state.handle : 'You.';
    const intro = hasF
      ? 'Everyone who will take part is still to be announced. Your line shows what you have done on this page; the rest fills in when registrations open.'
      : 'Everyone who will take part is still to be announced. Start your own line: capture a practice flag.';
    const fillNote = done ? done + ' of ' + of + ' practice flags captured' : 'Nothing on record yet';
    return { rows: rows, intro: intro, any: hasF, none: !hasF, bodyCls: hasF ? '' : 'cfd-none', openBoard: this.openBoard, you: you, youLen: Math.max(4, you.length), fill: fill, fillNote: fillNote, youLabel: (this.state.handle ? '@' + this.state.handle : 'You') + ': ' + fillNote + '.', note: this.state.note, rally: this.rally, toBadge: this.toBadge };
  }
}
