(function () {
  'use strict';
  const button = document.getElementById('requestDirectoryReview');
  const selector = document.getElementById('reviewDirectory');
  const status = document.getElementById('reviewStatus');
  if (!button || !selector || !status) return;
  button.disabled = false;
  button.addEventListener('click', async () => {
    if (!selector.value) { status.textContent = 'Choose a directory first.'; selector.focus(); return; }
    button.disabled = true;
    selector.disabled = true;
    status.textContent = 'Sending your review request…';
    try {
      const response = await fetch('/api/directory-review', {
        method:'POST', credentials:'omit', headers:{'content-type':'application/json'},
        body:JSON.stringify({directory:selector.value})
      });
      if (response.status === 202) {
        status.textContent = 'Review requested. A change has not been verified; review timing is not guaranteed.';
        selector.value = '';
      } else if (response.status === 429) status.textContent = 'Too many requests. Please try again later.';
      else if (response.status === 503 || response.status === 404) status.textContent = 'Review requests are not available right now. Please check the official directory directly.';
      else status.textContent = 'The request could not be accepted. Please check the official directory directly.';
    } catch { status.textContent = 'The request could not be sent. Please check the official directory directly.'; }
    finally { button.disabled = false; selector.disabled = false; }
  });
})();
