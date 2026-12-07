(() => {
  if (!('IntersectionObserver' in window) ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const selector = '.about-grid article, .about-bottom, .support-support-card';
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) {
        continue;
      }
      entry.target.classList.add('help-visible');
      observer.unobserve(entry.target);
    }
  },
    { threshold: 0.06, rootMargin: '0px 0px 65px 0px' });
  function observeVisibleElements() {
    for (const element of document.querySelectorAll(selector)) {
      if (element.closest('.screen[hidden]') || element.classList.contains('help-reveal')) {
        continue;
      }
      element.classList.add('help-reveal');
      observer.observe(element);
    }
  }
  let pending = false;
  const changes = new MutationObserver(() => {
    if (pending) {
      return;
    }
    pending = true;
    requestAnimationFrame(() => {
      pending = false;
      observeVisibleElements();
    });
  });
  changes.observe(document.querySelector('main'),
    {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['hidden']
    });
  observeVisibleElements();
})();
