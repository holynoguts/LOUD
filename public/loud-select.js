(() => {
  let activeSelect = null;
  let menu = null;
  let scheduled = false;

  function triggerFor(select) {
    return select.closest('.loud-select')?.querySelector('.loud-select-trigger');
  }

  function closeMenu() {
    const trigger = activeSelect ? triggerFor(activeSelect) : null;
    trigger?.setAttribute('aria-expanded', 'false');
    trigger?.closest('.loud-select')?.classList.remove('is-open');
    menu?.remove();
    menu = null;
    activeSelect = null;
  }

  function positionMenu() {
    if (!menu || !activeSelect?.isConnected) {
      if (menu) {
        closeMenu();
      }
      return;
    }

    const trigger = triggerFor(activeSelect);
    if (!trigger) {
      return closeMenu();
    }
    const bounds = trigger.getBoundingClientRect();
    const width = Math.min(Math.max(bounds.width, 220), window.innerWidth - 20);
    const left = Math.max(10, Math.min(bounds.left, window.innerWidth - width - 10));
    const below = window.innerHeight - bounds.bottom - 12;
    const above = bounds.top - 12;
    const showAbove = below < 190 && above > below;
    const room = Math.max(100, showAbove ? above : below);

    menu.style.width = `${width}px`;
    menu.style.maxHeight = `${Math.min(320, room)}px`;
    menu.style.left = `${left}px`;
    menu.style.top = showAbove
      ? `${Math.max(8, bounds.top - Math.min(menu.scrollHeight, room) - 6)}px`
      : `${bounds.bottom + 6}px`;
  }

  function selectOption(index) {
    const select = activeSelect;
    if (!select || !select.options[index] || select.options[index].disabled
      || select.options[index].parentElement?.disabled) {
      return;
    }

    select.selectedIndex = index;
    const trigger = triggerFor(select);
    closeMenu();
    updateTrigger(select);
    select.dispatchEvent(new Event('input', { bubbles: true }));
    select.dispatchEvent(new Event('change', { bubbles: true }));
    trigger?.focus({ preventScroll: true });
  }

  function showMenu(select) {
    if (activeSelect === select) {
      closeMenu();
      return;
    }

    closeMenu();
    if (select.disabled) {
      return;
    }

    activeSelect = select;
    const trigger = triggerFor(select);
    trigger?.closest('.loud-select')?.classList.add('is-open');
    trigger?.setAttribute('aria-expanded', 'true');

    menu = document.createElement('div');
    menu.className = 'loud-select-popup';
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', select.getAttribute('aria-label') || 'Выберите вариант');

    [...select.options].forEach((option, index) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'loud-select-option';
      item.textContent = option.textContent.trim();
      item.disabled = option.disabled || option.parentElement?.disabled === true;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(index === select.selectedIndex));
      if (index === select.selectedIndex) {
        item.classList.add('selected');
      }
      item.addEventListener('click', () => selectOption(index));
      menu.append(item);
    });

    menu.addEventListener('keydown', event => {
      const items = [...menu.querySelectorAll('.loud-select-option:not(:disabled)')];
      if (!items.length) {
        return;
      }

      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const direction = event.key === 'ArrowDown' ? 1 : -1;
        const current = items.indexOf(document.activeElement);
        const next = (current + direction + items.length) % items.length;
        items[next]?.focus();
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        document.activeElement?.click();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        const original = triggerFor(select);
        closeMenu();
        original?.focus();
      }
    });

    document.body.append(menu);
    positionMenu();
    const selected = menu.querySelector('.selected');
    if (selected) {
      menu.scrollTop = Math.max(0, selected.offsetTop - menu.offsetTop - 28);
    }
  }

  function updateTrigger(select) {
    const trigger = triggerFor(select);
    if (!trigger) {
      return;
    }
    const label = select.options[select.selectedIndex]?.textContent.trim()
      || select.options[0]?.textContent.trim()
      || 'Выберите';
    trigger.querySelector('.loud-select-value').textContent = label;
    trigger.disabled = select.disabled;
  }

  function attach(select) {
    if (!select.isConnected || select.multiple || select.size > 1) {
      return;
    }
    if (select.closest('[data-native-select]')) {
      return;
    }

    if (select.dataset.loudEnhanced === 'true') {
      if (select.closest('.loud-select')) {
        updateTrigger(select);
        return;
      }
      delete select.dataset.loudEnhanced;
    }

    const wrapper = document.createElement('span');
    wrapper.className = 'loud-select';
    select.before(wrapper);
    wrapper.append(select);
    select.classList.add('loud-select-native');
    select.dataset.loudEnhanced = 'true';
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'loud-select-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', select.getAttribute('aria-label') || 'Выберите вариант');
    trigger.innerHTML = '<span class="loud-select-value"></span><svg class="loud-select-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    wrapper.append(trigger);

    trigger.addEventListener('pointerdown', event => event.stopPropagation());
    trigger.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      showMenu(select);
    });
    trigger.addEventListener('keydown', event => {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
        event.preventDefault();
        if (activeSelect !== select) {
          showMenu(select);
        }
        const options = [...menu?.querySelectorAll('.loud-select-option:not(:disabled)') || []];
        const chosen = options.findIndex(item => item.classList.contains('selected'));
        const offset = event.key === 'ArrowUp' ? -1 : event.key === 'ArrowDown' ? 1 : 0;
        options[(chosen + offset + options.length) % options.length]?.focus();
      }
    });

    select.addEventListener('change', () => updateTrigger(select));
    select.addEventListener('invalid', event => {
      event.preventDefault();
      trigger.focus();
    });
    select.addEventListener('mousedown', event => event.preventDefault());
    updateTrigger(select);
  }

  function refresh() {
    if (activeSelect && !activeSelect.isConnected) {
      closeMenu();
    }
    for (const select of document.querySelectorAll('select')) attach(select);
    if (activeSelect) {
      updateTrigger(activeSelect);
      if (activeSelect.disabled) {
        closeMenu();
      }
      else positionMenu();
    }
  }

  function queueRefresh() {
    if (scheduled) {
      return;
    }
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      refresh();
    });
  }

  document.addEventListener('pointerdown', event => {
    if (activeSelect && !event.target.closest('.loud-select-trigger, .loud-select-popup')) {
      closeMenu();
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && activeSelect) {
      closeMenu();
    }
  });
  document.addEventListener('change', event => {
    if (event.target instanceof HTMLSelectElement) {
      updateTrigger(event.target);
    }
  });
  document.addEventListener('reset', () => queueMicrotask(queueRefresh), true);
  window.addEventListener('resize', positionMenu);
  window.addEventListener('scroll', positionMenu, true);

  const observer = new MutationObserver(changes => {
    if (!changes.some(change => {
      const target = change.target.nodeType === Node.ELEMENT_NODE
        ? change.target : change.target.parentElement;
      if (target?.closest?.('select')) {
        return true;
      }
      return [...change.addedNodes].some(node => node.nodeType === Node.ELEMENT_NODE
        && (node.matches('select') || node.querySelector('select')));
    })) {
      return;
    }
    queueRefresh();
  });

  function init() {
    refresh();
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['disabled', 'selected']
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
