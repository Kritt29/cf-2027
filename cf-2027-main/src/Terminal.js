class Component extends DCLogic {
  constructor(...args) {
    super(...args);
    this.state = { open: false, input: '', lines: [] };
    this.L = [];
    this.hist = [];
    this.hPos = -1;
    this.draft = '';
    this.prevFocus = null;
    this.pending = null;
    this.panelEl = null;
    this.logEl = null;
    this.inputEl = null;
    this.PROMPT = 'guest@cyberfest27:~$';
    this.CMDS = ['help', 'about', 'ctf', 'hackathon', 'venue', 'dates', 'register', 'contact', 'socials', 'ls', 'cat', 'curl', 'flags', 'submit', 'cd', 'whoami', 'sudo', 'history', 'clear', 'exit'];
    this.SECTIONS = ['about', 'event', 'ctf', 'hackathon', 'sessions', 'schedule', 'venue', 'partners', 'committee', 'contact', 'register'];

    this.setPanel = (el) => { this.panelEl = el; };
    this.setLog = (el) => { this.logEl = el; };
    this.setInput = (el) => { this.inputEl = el; };
    this.open = () => this.doOpen();
    this.close = () => this.doClose();
    this.onInput = (e) => { this.setState({ input: e.target.value }); };
    this.onSubmit = (e) => {
      e.preventDefault();
      const v = this.state.input;
      this.setState({ input: '' });
      this.exec(v);
    };
    this.onInputKey = (e) => this.inputKey(e);
    this.onPanelKey = (e) => this.panelKey(e);
    this.onLogClick = (e) => {
      if (window.innerWidth < 700 || (e.target && e.target.closest && e.target.closest('a'))) return;
      const sel = window.getSelection && window.getSelection();
      if (sel && String(sel).length) return;
      if (this.inputEl) this.inputEl.focus();
    };
    this.onGlobalKey = (e) => {
      if (this.state.open) {
        if (e.key === 'Escape') { e.preventDefault(); this.doClose(); }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing) return;
      if (e.key !== '\x60' && !(e.code === 'Backquote' && !e.shiftKey && e.key !== 'Dead')) return;
      const t = e.target;
      const tag = t && t.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;
      e.preventDefault();
      this.doOpen();
    };
    this.onTermEvent = () => this.doOpen();
    this.onFocusIn = (e) => {
      if (this.state.open && this.panelEl && !this.panelEl.contains(e.target) && this.inputEl) this.inputEl.focus();
    };
  }

  componentDidMount() {
    window.addEventListener('keydown', this.onGlobalKey);
    window.addEventListener('cf-term', this.onTermEvent);
    document.addEventListener('focusin', this.onFocusIn);
  }

  componentWillUnmount() {
    window.removeEventListener('keydown', this.onGlobalKey);
    window.removeEventListener('cf-term', this.onTermEvent);
    document.removeEventListener('focusin', this.onFocusIn);
    this.pending = null;
  }

  componentDidUpdate() {
    const log = this.logEl;
    if (!log) return;
    const p = this.pending;
    this.pending = null;
    if (p && p.count && log.children && !this.reduced() && typeof log.children[0] !== 'undefined' && log.children[0].animate) {
      // Fast type-on: wipe each new line in sequence, 300ms in total. Text is in the DOM at once, so screen readers read it whole.
      const dur = Math.max(12, Math.min(140, Math.floor(300 / p.count)));
      for (let i = 0; i < p.count; i++) {
        const el = log.children[p.from + i];
        if (!el || !el.animate) continue;
        const chars = Math.max(1, Math.min(40, (el.textContent || '').length));
        try {
          el.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: dur, delay: i * dur, easing: 'steps(' + chars + ', end)', fill: 'backwards' });
        } catch (err) { /* decorative only */ }
      }
    }
    log.scrollTop = log.scrollHeight;
  }

  reduced() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  doOpen() {
    if (this.state.open) { if (this.inputEl) this.inputEl.focus(); return; }
    this.prevFocus = document.activeElement;
    this.L = [];
    this.hPos = -1;
    this.setState({ open: true, input: '', lines: [] }, () => {
      if (this.inputEl) this.inputEl.focus();
      this.append([], [
        this.line(['CyberFest 2027 conclave terminal.']),
        this.line(['Digital Defence Club, CBIT Hyderabad.']),
        this.line(['type ', this.tx('help', 'cft-p'), '.'])
      ]);
    });
  }

  doClose() {
    if (!this.state.open) return;
    this.setState({ open: false }, () => {
      const p = this.prevFocus;
      this.prevFocus = null;
      if (p && p !== document.body && document.contains(p) && p.focus) {
        try { p.focus({ preventScroll: true }); } catch (err) { p.focus(); }
      }
    });
  }

  tx(t, cls) { return { t: t, cls: cls || '', plain: true }; }
  lk(t, href) {
    const ext = /^https?:/.test(href);
    return { t: t, href: href, target: ext ? '_blank' : undefined, rel: ext ? 'noopener noreferrer' : undefined };
  }
  line(parts, cls) {
    return { cls: cls || '', segs: parts.map((p) => (typeof p === 'string' ? this.tx(p) : p)) };
  }

  append(echo, out) {
    const from = this.L.length + echo.length;
    this.L = this.L.concat(echo, out);
    this.pending = { from: from, count: out.length };
    this.setState({ lines: this.L });
  }

  exec(raw) {
    const cmd = String(raw || '').trim();
    const echo = [this.line([this.tx(this.PROMPT + ' ', 'cft-p'), this.tx(cmd)], 'cft-cmd')];
    this.hPos = -1;
    this.draft = '';
    if (!cmd) { this.append(echo, []); return; }
    if (this.hist[this.hist.length - 1] !== cmd) this.hist.push(cmd);
    const parts = cmd.split(/\s+/);
    const name = parts[0].toLowerCase();
    const arg = parts.slice(1).join(' ');
    const l = (...p) => this.line(p);
    const t = (s, c) => this.tx(s, c);
    let out = [];
    switch (name) {
      case 'help':
        out = [
          l('Commands:'),
          l(t('  help       ', 'cft-p'), 'list commands'),
          l(t('  about      ', 'cft-p'), 'what CyberFest 2027 is'),
          l(t('  ctf        ', 'cft-p'), 'Capture The Flag'),
          l(t('  hackathon  ', 'cft-p'), 'the Hackathon'),
          l(t('  venue      ', 'cft-p'), 'where to find us'),
          l(t('  dates      ', 'cft-p'), 'event dates'),
          l(t('  register   ', 'cft-p'), 'how to register'),
          l(t('  contact    ', 'cft-p'), 'who to reach'),
          l(t('  socials    ', 'cft-p'), 'where to follow'),
          l(t('  ls         ', 'cft-p'), 'list page sections and files'),
          l(t('  cat <file> ', 'cft-p'), 'print a file'),
          l(t('  curl       ', 'cft-p'), 'fetch this page and show its first lines'),
          l(t('  ./gate     ', 'cft-p'), 'a small program that wants a passphrase'),
          l(t('  flags      ', 'cft-p'), 'practice flag status'),
          l(t('  submit <f> ', 'cft-p'), 'submit a practice flag'),
          l(t('  cd <name>  ', 'cft-p'), 'jump to a section'),
          l(t('  whoami     ', 'cft-p'), 'who you are'),
          l(t('  history    ', 'cft-p'), 'commands so far'),
          l(t('  clear      ', 'cft-p'), 'clear the screen'),
          l(t('  exit       ', 'cft-p'), 'close the terminal (or press Esc)')
        ];
        break;
      case 'about':
        out = [
          l('CyberFest 2027 is the cybersecurity conclave of the Digital Defence Club at Chaitanya Bharathi Institute of Technology (CBIT), Hyderabad.'),
          l('Two competitions, Capture The Flag and the Hackathon, with workshops planned alongside.')
        ];
        break;
      case 'ctf':
        out = [
          l(t('Think. Break. Solve.', 'cft-cmd')),
          l('Teams search deliberately vulnerable systems for hidden flags.'),
          l('Team size: 1 to 3 members. Format and scoring: to be announced.'),
          l(t('Hint: a practice flag is hidden in the CTF section. Try ', 'cft-m'), t('cd ctf', 'cft-p'), t('.', 'cft-m'))
        ];
        break;
      case 'hackathon':
        out = [
          l(t('Ideate. Build. Impact.', 'cft-cmd')),
          l('Take a security problem from idea to working prototype.'),
          l('Team size: 3 to 5 members. See the Hackathon section for themes. Prize pool: ₹1,00,000. Duration: to be announced.')
        ];
        break;
      case 'venue':
        out = [
          l('Chaitanya Bharathi Institute of Technology (CBIT)'),
          l('Gandipet, Hyderabad, Telangana 500075'),
          l('17.392° N  78.317° E'),
          l(this.lk('open map', 'https://www.google.com/maps/search/?api=1&query=Chaitanya+Bharathi+Institute+of+Technology+Hyderabad'))
        ];
        break;
      case 'dates':
        out = [l('Dates: 29–30 January 2027. See the Schedule section.')];
        break;
      case 'register':
        out = [
          l('Registration: ', this.lk('Open registration', '/registration/')),
          l('Follow for updates: ', this.lk('instagram.com/ddc_cbit', 'https://www.instagram.com/ddc_cbit/'))
        ];
        break;
      case 'contact':
        out = [
          l('Email: ', this.lk('ccc@cbit.ac.in', 'mailto:ccc@cbit.ac.in')),
          l('Ms. P. Kiranmaie: ', this.lk('+91 90323 15262', 'tel:+919032315262')),
          l('Dr. Ramu Kuchipudi: ', this.lk('+91 99599 83801', 'tel:+919959983801'))
        ];
        break;
      case 'socials':
        out = [
          l('Instagram: ', this.lk('instagram.com/ddc_cbit', 'https://www.instagram.com/ddc_cbit/')),
          l('LinkedIn: ', this.lk('in.linkedin.com/company/digital-defence-club', 'https://in.linkedin.com/company/digital-defence-club'))
        ];
        break;
      case 'ls':
        out = [l(this.SECTIONS.join('  ')), l(t('gate  gate.c', 'cft-m'))];
        break;
      case 'cat':
        if (arg === 'gate.c') {
          out = ['int main(int argc, char **argv) {', '  char want[] = "dne_ot_dne";', '  char got[32];', '  strncpy(got, argv[1], 31);', '  reverse(got);', '  if (strcmp(got, want) == 0) {', '    puts(FLAG);', '    return 0;', '  }', '  puts("gate: no.");', '  return 1;', '}'].map((x) => l(x));
        } else if (arg === 'gate') out = [l('cat: gate: binary file. Try gate.c')];
        else if (!arg) out = [l('usage: cat <file>. try ls')];
        else out = [l('cat: ' + arg + ': no such file')];
        break;
      case 'curl':
      case 'source': {
        out = [l(t('GET / 200 text/html', 'cft-m')), l('<!doctype html>'), l('<html lang="en">')];
        try {
          const w = document.createTreeWalker(document, NodeFilter.SHOW_COMMENT); const n = w.nextNode();
          if (n) { out.push(l('<!--')); String(n.nodeValue).split('\n').forEach((x) => { if (x.trim()) out.push(l(x)); }); out.push(l('-->')); }
        } catch (err) { /* no DOM walker */ }
        out.push(l('<head>'), l(t('... the rest is longer than a phone screen.', 'cft-m')));
        break;
      }
      case './gate':
      case 'gate': {
        const hf = window.CFHunt;
        if (!arg) { out = [l('gate: passphrase required.'), l('usage: ./gate <passphrase>')]; break; }
        if (arg.split('').reverse().join('') === 'dne_ot_dne') {
          out = [l('gate: passphrase accepted.')];
          if (hf) { out.push(l(t(hf.flag('rev'), 'cft-p'))); hf.capture('rev'); }
        } else out = [l('gate: no.')];
        break;
      }
      case 'flags': {
        const hf = window.CFHunt;
        if (!hf) { out = [l('flags: unavailable.')]; break; }
        out = [l('Practice flags ' + hf.count() + ' of ' + hf.total + '. Not part of the 2027 competition.')];
        hf.list().forEach((f) => out.push(l(t(f.found ? '  [x] ' : '  [ ] ', 'cft-p'), f.cat)));
        out.push(l(t('submit <flag> to claim one. The board opens from the flag counter.', 'cft-m')));
        break;
      }
      case 'submit': {
        const hf = window.CFHunt;
        if (!arg) { out = [l('usage: submit <flag>')]; break; }
        const r = hf ? hf.submit(arg) : { ok: false };
        out = [l(!r.ok ? 'submit: not a flag on this page.' : r.already ? 'submit: already captured.' : 'submit: captured.')];
        break;
      }
      case 'cd': {
        const sec = arg.toLowerCase().replace(/^\.?\/+|\/+$/g, '');
        if (!sec) { out = [l('usage: cd <section>. try ls')]; break; }
        if (this.SECTIONS.indexOf(sec) < 0) { out = [l('cd: no such section: ' + sec + '. try ls')]; break; }
        const el = document.getElementById(sec);
        if (!el) { out = [l('cd: section not on this page: ' + sec)]; break; }
        this.doClose();
        const top = el.getBoundingClientRect().top + window.pageYOffset - 56;
        window.scrollTo({ top: Math.max(0, top), behavior: this.reduced() ? 'auto' : 'smooth' });
        return;
      }
      case 'whoami':
        out = [l('guest. not registered yet. type \x60register\x60.')];
        break;
      case 'sudo':
        out = [l('guest is not in the sudoers file. This incident will be reported to the organisers.')];
        break;
      case 'history':
        out = this.hist.map((h, i) => l(t(String(i + 1).padStart(4, ' ') + '  ', 'cft-m'), h));
        break;
      case 'clear':
        this.L = [];
        this.pending = null;
        this.setState({ lines: [] });
        return;
      case 'exit':
        this.doClose();
        return;
      default:
        out = [l('command not found: ' + parts[0] + '. type help')];
    }
    this.append(echo, out);
  }

  complete() {
    const v = this.state.input.replace(/^\s+/, '');
    let pool, word, head;
    const cdm = /^cd\s+(\S*)$/i.exec(v);
    if (cdm) { pool = this.SECTIONS; word = cdm[1].toLowerCase(); head = 'cd '; }
    else if (/\s/.test(v) || !v) return false;
    else { pool = this.CMDS; word = v.toLowerCase(); head = ''; }
    const m = pool.filter((c) => c.indexOf(word) === 0);
    if (!m.length) return false;
    if (m.length === 1) { this.setState({ input: head + m[0] + (head ? '' : (m[0] === 'cd' || m[0] === 'sudo' ? ' ' : '')) }); return true; }
    let pre = m[0];
    m.forEach((c) => { while (c.indexOf(pre) !== 0) pre = pre.slice(0, -1); });
    if (pre.length > word.length) { this.setState({ input: head + pre }); return true; }
    this.append([this.line([this.tx(this.PROMPT + ' ', 'cft-p'), this.tx(this.state.input)], 'cft-cmd')], [this.line([m.join('  ')])]);
    return true;
  }

  inputKey(e) {
    if (e.key === 'Tab' && !e.shiftKey) {
      if (this.complete()) e.preventDefault();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!this.hist.length) return;
      if (this.hPos === -1) { this.draft = this.state.input; this.hPos = this.hist.length; }
      this.hPos = Math.max(0, this.hPos - 1);
      this.setState({ input: this.hist[this.hPos] });
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (this.hPos === -1) return;
      this.hPos += 1;
      if (this.hPos >= this.hist.length) { this.hPos = -1; this.setState({ input: this.draft }); }
      else this.setState({ input: this.hist[this.hPos] });
    }
  }

  panelKey(e) {
    if (e.defaultPrevented || e.key !== 'Tab' || !this.panelEl) return;
    const f = Array.prototype.filter.call(this.panelEl.querySelectorAll('button,a[href],input,[tabindex="0"]'), (el) => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    const a = document.activeElement;
    const inside = this.panelEl.contains(a);
    if (e.shiftKey && (a === first || !inside)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (a === last || !inside)) { e.preventDefault(); first.focus(); }
  }

  renderVals() {
    const lines = this.state.lines.map((ln) => ({ cls: ln.cls, segs: ln.segs }));
    const chips = ['help', 'ls', 'curl', 'flags', 'register'].map((c) => ({ label: c, run: () => this.exec(c) }));
    return {
      open: this.state.open,
      input: this.state.input,
      lines: lines,
      chips: chips,
      close: this.close,
      setPanel: this.setPanel,
      setLog: this.setLog,
      setInput: this.setInput,
      onPanelKey: this.onPanelKey,
      onLogClick: this.onLogClick,
      onSubmit: this.onSubmit,
      onInput: this.onInput,
      onInputKey: this.onInputKey
    };
  }
}
