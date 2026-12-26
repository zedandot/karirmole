import { $ } from './dom.js';

const FOCUSABLE = 'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export function createModalShell(audio, { onToggle } = {}) {
  let open = false;
  let lastFocus = null;
  const backdrop = $('modal-backdrop');
  const box = backdrop.querySelector('.modal-box');
  const titleEl = $('modal-title');
  const bodyEl = $('modal-body');
  const closeBtn = $('btn-modal-close');

  function trapFocus(e) {
    if (!open || e.key !== 'Tab') return;
    const items = [...box.querySelectorAll(FOCUSABLE)].filter(el => el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function close() {
    if (!open) return;
    backdrop.classList.add('hidden');
    box.classList.remove('cozy-rpg-box');
    open = false;
    document.removeEventListener('keydown', trapFocus);
    onToggle?.(false);
    lastFocus?.focus?.();
  }

  function show(title, renderFn, opts = {}) {
    lastFocus = document.activeElement;
    titleEl.textContent = title;
    box.classList.toggle('cozy-rpg-box', !!opts.cozy);
    bodyEl.innerHTML = '';
    renderFn(bodyEl);
    backdrop.classList.remove('hidden');
    open = true;
    onToggle?.(true);
    document.addEventListener('keydown', trapFocus);
    const firstFocus = opts.cozy ? box.querySelector('[data-menu-tab].active, button') : closeBtn;
    (firstFocus || closeBtn).focus();
  }

  closeBtn.addEventListener('click', () => { audio.play('click'); close(); });
  backdrop.addEventListener('click', e => { if (e.target === backdrop) close(); });

  return {
    open: show,
    close,
    isOpen: () => open,
  };
}
