class Component extends DCLogic {
  constructor(...args) {
    super(...args);
    this.state = { v: '', phase: 'cfs-in', num: '', name: '' };
    this.timers = [];
    // One global entry point. `jump` performs the instant scroll while the screen is covered.
    window.CFShift = { go: (o) => this.go(o), busy: () => !!this.busy };
  }
  componentWillUnmount() { this.timers.forEach(clearTimeout); if (window.CFShift) delete window.CFShift; }
  later(fn, ms) { this.timers.push(setTimeout(fn, ms)); }
  go(o) {
    if (this.busy) { o.jump(); return; }
    this.busy = true;
    const v = o.id === 'ctf' ? 'cut' : o.id === 'hackathon' ? 'stack' : 'wipe';
    const cover = v === 'stack' ? 400 : 360;   // time until the screen is fully covered (+ a short hold on the word)
    const leave = v === 'stack' ? 380 : 340;
    this.setState({ v: v, phase: 'cfs-in', num: o.num || '', name: o.name || '' });
    this.later(() => {
      o.jump();
      // two frames so the scroll engine has written the destination's state before the cover leaves
      requestAnimationFrame(() => requestAnimationFrame(() => {
        this.setState({ phase: 'cfs-out' });
        this.later(() => { this.setState({ v: '' }); this.busy = false; if (o.done) o.done(); }, leave);
      }));
    }, cover);
  }
  renderVals() {
    const s = this.state, out = s.phase === 'cfs-out';
    // four courses, ground up; delays stagger the drop on the way in and the fall on the way out (ground first)
    const split = [[3, 2, 4], [1], [2, 5, 2], [2, 3, 3]];
    const tone = [[0.1, 0.03, 0.16], [0.02], [0.2, 0.05, 0.11], [0.13, 0, 0.05]]; // the stage's mosaic, kept dark so the cover never flashes
    const courses = split.map((mods, i) => ({
      bottom: i * 25,
      delay: (out ? i * 0.03 : i * 0.04).toFixed(3),
      mods: mods.map((f, j) => ({ f: f, t: tone[i][j], cls: i === 3 && j === 1 ? 'cfs-key' : '' })),
    }));
    return {
      cut: s.v === 'cut', stack: s.v === 'stack', wipe: s.v === 'wipe',
      phase: s.phase, num: s.num, name: s.name, courses: courses,
      blue: this.props.blue || '#86BECE',
    };
  }
}
