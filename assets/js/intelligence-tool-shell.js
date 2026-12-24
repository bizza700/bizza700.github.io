/* Keep sticky navigation and in-page anchors below the actual corporate header. */
(() => {
  const header = document.querySelector('.navbar');
  const shell = document.querySelector('.ab-tool-shell');
  const nav = shell?.querySelector('.ab-tool-nav');
  if (!header || !shell || !nav) return;
  function measure() {
    const headerHeight = Math.ceil(header.getBoundingClientRect().height);
    const navHeight = getComputedStyle(nav).position === 'sticky'
      ? Math.ceil(nav.getBoundingClientRect().height) : 0;
    shell.style.setProperty('--site-header-height', headerHeight + 'px');
    shell.style.setProperty('--tool-nav-height', navHeight + 'px');
  }
  measure();
  window.addEventListener('resize', measure);
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(measure);
    observer.observe(header);
    observer.observe(nav);
  }
})();
