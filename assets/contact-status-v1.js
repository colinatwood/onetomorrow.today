(function () {
  'use strict';
  // Device calendar is a convenience, not an authoritative clock or review.
  const today = new Date();
  if (Number.isNaN(today.getTime())) return;
  const day = [today.getFullYear(), String(today.getMonth()+1).padStart(2,'0'), String(today.getDate()).padStart(2,'0')].join('-');
  document.querySelectorAll('[data-contact-status][data-review-after]').forEach(element => {
    if (element.dataset.contactStatus !== 'active') return;
    const due=element.dataset.reviewAfter;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(due)) return;
    element.textContent = day > due ? 'Review overdue — check the official source before use.' : 'Source reviewed; confirm it is current before use.';
  });
})();
