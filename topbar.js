/* topbar.js: the one bar at the top of every page: Lessons, Saw Smith, Videos, Ask, Full pieces.
   Use: <script src="../topbar.js" data-here="smith"></script>, the first thing in the body. data-here says which one you are in: smith, full, or nothing.
   The bar never scrolls away. Its height is the CSS variable --bar, and the page gets that much room at the top: use calc(100dvh - var(--bar)) for a page as tall as the phone.
   SawBar.show(false) takes the bar away (while a game is played, say) and --bar is 0px. SawBar.show(true) brings it back.
   The course page has this same script inside it, with buttons in place of the first links (data-here="course"). */
(() => {
  const me = document.currentScript, here = me.dataset.here || '', course = here === 'course', far = me.dataset.far || '', root = (me.getAttribute('src') || '').replace(/topbar\.js.*$/, ''), out = far ? ' target="_blank" rel="noopener"' : '';
  const css = `:root{--bar:44px}html.noBar{--bar:0px}html.noBar .sawBar{display:none}html{scroll-padding-top:calc(var(--bar) + 8px)}body{padding-top:var(--bar)}
.sawBar,.sawBar *{box-sizing:border-box}.sawBar{position:fixed;top:0;left:0;right:0;z-index:90;height:44px;margin:0;padding:3px 4px;display:flex;gap:3px;background:#15181a}
.sawBar>*{position:relative;flex:1 0 auto;width:auto;min-width:0;min-height:0;height:38px;margin:0;padding:0 3px;border:0;border-radius:4px;display:flex;flex-direction:row;align-items:center;justify-content:center;gap:4px;font:700 14px/1 Barlow,"Segoe UI",sans-serif;font-size:clamp(12px,3.9vw,17px);white-space:nowrap;text-decoration:none;cursor:pointer;color:#15181a;background:linear-gradient(#dde3e6,#b8c1c6);box-shadow:inset 0 -2px #7e8a91}
.sawBar>*::after{content:"";position:absolute;inset:-3px -1.5px}.sawBar>:focus-visible{outline:3px solid #ff7a3c;outline-offset:-1px}
.sawBar svg{width:9px;height:7px;flex:none;fill:currentColor}.sawBar .shut{display:none}
.sawBar>[aria-current]{background:#ffe6a0;box-shadow:inset 0 -2px #dfa955}
.sawBar [aria-expanded=true] .open{display:none}.sawBar [aria-expanded=true] .shut{display:inline}.sawBar [aria-expanded=true] svg{transform:rotate(180deg)}
@media(min-width:760px){.sawBar{padding:3px 12px;gap:6px}.sawBar>*{flex:0 1 150px}}`;
  const arrow = '<svg viewBox="0 0 10 8" aria-hidden="true"><path d="M0 1h10L5 8z"/></svg>', on = x => here === x ? ' aria-current="page"' : '';
  const less = `<span class="open">Lessons</span><span class="shut">Close</span>${arrow}`;
  const html = (course ? `<button id="menu" aria-expanded="false">${less}</button>` : `<a href="${root}index.html#steps">${less}</a>`)
    + `<a${course ? ' id="smithTop"' : ''} href="${far || root}saw-smith/index.html"${out}${on('smith')}>Saw Smith</a>`
    + (course ? '<button id="alongTop">Videos</button><button id="askTop">Ask</button>' : `<a href="${root}index.html#follow">Videos</a><a href="${root}index.html#ask">Ask</a>`)
    + `<a${course ? ' id="fullTop"' : ''} href="${far || root}full/index.html"${out}${on('full')}>Full pieces</a>`;
  me.insertAdjacentHTML('afterend', `<style>${css}</style><nav class="sawBar" aria-label="The whole site">${html}</nav>`);
  window.SawBar = {show: yes => document.documentElement.classList.toggle('noBar', !yes)};
})();
