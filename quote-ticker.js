export function createQuoteTicker({ getSettings, esc, btn }) {
  let order = [], source = '', paused = false;
  const label = () => paused ? 'Resume scrolling quotes' : 'Pause scrolling quotes';

  function view() {
    const { enabled, quotes } = getSettings();
    if (!enabled || !quotes.length) return '';
    const key = JSON.stringify(quotes);
    if (source !== key) {
      source = key;
      order = [...quotes];
      for (let i = order.length - 1; i > 0; i--) {
        const next = Math.floor(Math.random() * (i + 1));
        [order[i], order[next]] = [order[next], order[i]];
      }
    }
    const baseWidth = order.reduce((sum, quote) => sum + quote.length * 7 + 32, 0);
    const repetitions = Math.ceil(900 / baseWidth);
    const group = order.map(quote => `<span class="quote-item">${esc(quote)}<i aria-hidden="true">·</i></span>`).join('');
    const visualGroup = Array.from({ length: repetitions }, (_, index) =>
      `<span class="quote-cycle" ${index ? 'aria-hidden="true"' : ''}>${group}</span>`).join('');
    // Approximate text width at 14px and move about 75px per second.
    const seconds = Math.max(5, Math.round(baseWidth * repetitions / 75));
    return `<div class="quote-ticker" ${paused ? 'data-paused' : ''} aria-label="Quote ticker">
      <div class="quote-window"><div class="quote-marquee" style="--quote-seconds:${seconds}s">
        <span class="quote-group">${visualGroup}</span><span class="quote-group" aria-hidden="true">${visualGroup}</span>
      </div></div>
      ${btn(paused ? '▶' : 'Ⅱ', 'quote-pause', 'quote-pause', `type="button" aria-label="${label()}"`)}
    </div>`;
  }

  function toggle(button) {
    paused = !paused;
    button.closest('.quote-ticker').toggleAttribute('data-paused', paused);
    button.textContent = paused ? '▶' : 'Ⅱ';
    button.setAttribute('aria-label', label());
  }

  return { view, toggle };
}
