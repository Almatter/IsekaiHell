(() => {
  const header = document.querySelector('.topbar');
  if (!header) return;

  // Sticky side panels need to clear the header even after its rows wrap.
  function syncHeaderHeight() {
    const height = getComputedStyle(header).position === 'sticky' ? header.offsetHeight : 0;
    document.documentElement.style.setProperty('--sticky-header-height', height + 'px');
  }

  syncHeaderHeight();
  new ResizeObserver(syncHeaderHeight).observe(header);
})();
