// Paste/run in the page (DevTools or the agent's JS tool) after load. Returns a summary.
// Measures: load timings, transfer sizes, LCP/CLS, rAF callbacks per second while idle
// at several scroll positions, and frame timing while scrolling the full page.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const nav = performance.getEntriesByType("navigation")[0] || {};
  const res = performance.getEntriesByType("resource");
  const kb = (n) => Math.round(n / 1024);
  const lcp = await new Promise((ok) => {
    let v = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (v = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
    setTimeout(() => ok(Math.round(v)), 200);
  });
  let cls = 0;
  new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) cls += e.value; })).observe({ type: "layout-shift", buffered: true });
  const longs = [];
  new PerformanceObserver((l) => l.getEntries().forEach((e) => longs.push(Math.round(e.duration)))).observe({ type: "longtask", buffered: false });

  // rAF counter
  const raf0 = window.requestAnimationFrame.bind(window);
  let calls = 0;
  window.requestAnimationFrame = (cb) => { calls++; return raf0(cb); };
  const idle = {};
  const H = document.documentElement.scrollHeight;
  for (const id of ["top", "ctf", "hackathon", "register"]) {
    const el = document.getElementById(id);
    if (!el) continue;
    scrollTo({ top: el.getBoundingClientRect().top + scrollY + 10, behavior: "instant" });
    await sleep(700);
    calls = 0;
    await sleep(1000);
    idle[id] = calls;
  }
  window.requestAnimationFrame = raf0;

  // scroll pass: advance ~ one step per frame, record frame deltas
  scrollTo({ top: 0, behavior: "instant" });
  await sleep(500);
  longs.length = 0;
  const deltas = [];
  await new Promise((done) => {
    let last = performance.now(), y = 0;
    const step = Math.max(24, innerHeight / 18);
    const tick = (t) => {
      deltas.push(t - last); last = t; y += step;
      scrollTo({ top: y, behavior: "instant" });
      if (y < H) raf0(tick); else done();
    };
    raf0(tick);
  });
  deltas.shift();
  deltas.sort((a, b) => a - b);
  const pct = (p) => Math.round(deltas[Math.floor(deltas.length * p)] * 10) / 10;
  scrollTo({ top: 0, behavior: "instant" });
  return {
    viewport: innerWidth + "x" + innerHeight,
    domContentLoaded: Math.round(nav.domContentLoadedEventEnd || 0),
    load: Math.round(nav.loadEventEnd || 0),
    lcp,
    cls: Math.round(cls * 1000) / 1000,
    requests: res.length,
    transferKB: kb(res.reduce((s, r) => s + (r.transferSize || 0), 0) + (nav.transferSize || 0)),
    decodedKB: kb(res.reduce((s, r) => s + (r.decodedBodySize || 0), 0) + (nav.decodedBodySize || 0)),
    domNodes: document.getElementsByTagName("*").length,
    pageHeight: H,
    idleRafPerSec: idle,
    scrollFrames: deltas.length,
    frameMs: { p50: pct(0.5), p90: pct(0.9), p99: pct(0.99), max: Math.round(deltas[deltas.length - 1]) },
    framesOver33ms: deltas.filter((d) => d > 33.4).length,
    longTasksDuringScroll: longs,
  };
})();
