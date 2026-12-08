// Reusable continuous right-to-left partner logo placeholder marquee.
// Animation and reduced-motion static layout are handled purely in CSS.
class Component extends DCLogic {
  renderVals() {
    const items = [];
    for (let i = 0; i < 9; i++) items.push({ id: i + 1 });
    return { items };
  }
}
