function renderContact() {
  el('contact-sub').textContent = `Submit your enquiry below - include the model or product type, required specs, quantity and delivery location. ${C.contact.responseTime}.`;
  el('contact-left').innerHTML = `
    ${C.contact.phones.map(p=>`<div class="ci"><div class="ci-icon"><i class="ti ti-phone"></i></div><div><div class="ci-label">Phone - ${p.label}</div><div class="ci-val"><a href="tel:${p.display.replace(/\s/g,'')}">${p.display}</a> <a href="https://wa.me/${p.whatsapp}" target="_blank" rel="noopener" title="Available on WhatsApp" style="margin-left:8px;"><i class="ti ti-brand-whatsapp" style="color:var(--green);"></i></a></div></div></div>`).join('')}
    <div class="ci"><div class="ci-icon"><i class="ti ti-mail"></i></div><div><div class="ci-label">Email</div><div class="ci-val"><a href="mailto:${C.contact.email}">${C.contact.email}</a> <button onclick="copyToClipboard('${C.contact.email}', () => {this.textContent='Copied!';setTimeout(()=>{this.textContent='Copy'},2000)})" style="margin-left:8px;background:none;border:1px solid var(--border);color:var(--text-muted);font-size:11px;padding:2px 8px;border-radius:var(--r);cursor:pointer;">Copy</button></div></div></div>
    <div class="ci"><div class="ci-icon"><i class="ti ti-clock"></i></div><div><div class="ci-label">Business Hours</div><div class="ci-val">${C.contact.hoursWeekday}<br>${C.contact.hoursSat}</div></div></div>`;

  el('lead-times-section').innerHTML = `
    <div class="lead-info">
      ${PRODUCT_LINES.map(line => {
        const leadTimes = line.leadTimes || C.leadTimes;
        return `
          <div class="lead-info-block" style="margin-bottom:12px;">
            <div class="lead-title"><i class="ti ti-clock" style="color:var(--green-dark);margin-right:6px;"></i>Manufacturing Lead Times (${line.name})</div>
            <div class="lead-row">
              Standard units: <strong>${leadTimes.standard}</strong><br>
              Custom / Bespoke: <strong>${leadTimes.custom}</strong><br>
              Bulk (5+ units): <strong>${leadTimes.fleet}</strong>
            </div>
          </div>`;
      }).join('')}
    </div>`;

  el('enquiry-select').innerHTML = C.enquiryTypes.map(t=>`<option>${t}</option>`).join('');
  el('product-category').innerHTML = '<option value="">- Select a category -</option>' + PRODUCT_LINES.map(line =>
    `<optgroup label="${line.name}">${line.categories.map(cat => `<option value="${cat.id}">${cat.title}</option>`).join('')}</optgroup>`
  ).join('');
  updateProductModels();
  setupContactForm();
  applyEnquiryPrefillFromURL();
}

/**
 * applyEnquiryPrefillFromURL — Now that the Selection Guide lives on its
 * own page, "Enquire" from a guide result hands off the model name and/or
 * a suggested message as URL query params (e.g. contact.html?model=SMP1-6)
 * rather than setting form fields directly the way the old single-page
 * version could. This reads those params once the form exists and applies
 * them. The "all categories" model dropdown already lists every model by
 * default, so no category needs to be pre-selected first.
 */
/**
 * applyEnquiryPrefillFromURL — Handles three handoff sources, all via URL
 * query params since there's no shared in-memory JS state across a real
 * page navigation:
 *   - The Selection Guide's "Enquire" button passes ?model=X&message=Y
 *   - The Products page accordion's "Enquire About This Range" button, and
 *     the homepage's category preview modal "Enquire" button, both pass
 *     ?category=X&message=Y (a whole range, not one specific model)
 *   - The Certifications page's "Request Documentation" button passes
 *     ?type=Y&message=Z (no model/category — it's a general documentation
 *     request, not tied to one product)
 * category is applied first (and re-scopes the model dropdown to just that
 * category) so a subsequent model param, if present, resolves against the
 * right option list.
 */
function applyEnquiryPrefillFromURL() {
  const category = getQueryParam('category');
  const model = getQueryParam('model');
  const message = getQueryParam('message');
  const type = getQueryParam('type');

  if (category) {
    const categorySelect = el('product-category');
    if (categorySelect) {
      categorySelect.value = category;
      updateProductModels();
    }
  }
  if (model) {
    const modelSelect = el('product-models');
    if (modelSelect) modelSelect.value = model;
  }
  if (message) {
    const textarea = document.querySelector('textarea[name="message"]');
    if (textarea) textarea.value = message;
  }
  if (type) {
    const typeSelect = el('enquiry-select');
    if (typeSelect) typeSelect.value = type;
  }
}

function updateProductModels() {
  const categoryId = el('product-category').value;
  const modelsSelect = el('product-models');
  modelsSelect.innerHTML = '';

  if (!categoryId) {
    modelsSelect.innerHTML = '<option value="">- Select a model -</option>';
    getAllCategories().forEach(cat => appendModelGroup(modelsSelect, cat));
    return;
  }

  const category = findCategoryById(categoryId);
  if (category) appendModelGroup(modelsSelect, category);
}

function appendModelGroup(modelsSelect, category) {
  const group = document.createElement('optgroup');
  group.label = category.title;

  category.tableRows.forEach(row => {
    const opt = document.createElement('option');
    opt.value = row[0];
    opt.textContent = row[0];
    group.appendChild(opt);
  });

  modelsSelect.appendChild(group);
}

/**
 * setupContactForm — sends the enquiry to the Google Apps Script web app
 * configured in C.enquiryEndpoint (site-config.js).
 *
 * Why a hidden iframe instead of fetch(): Apps Script web apps cannot send
 * CORS headers, so the browser would block reading a fetch() response even
 * when the enquiry was saved. Instead the form is submitted with
 * target="enquiry-sink" (a hidden iframe). The Apps Script replies with a
 * page that loads enquiry-relay.html (same site) with the result; that relay
 * page passes {source:'easysmith-enquiry', ok, code} up via postMessage.
 *
 * Anti-waste checks here (the Apps Script repeats all of them server-side):
 *   - name + email required (HTML "required" attributes)
 *   - at least one of: message, product category, model (stops blank enquiries)
 *   - submit button stays disabled while sending, and after a successful send
 *     until the visitor edits a field (stops repeat clicks / resends)
 *   - honeypot + time-trap fields (in contact.html) for bots
 */
var ENQUIRY_REPLY_TIMEOUT_MS = 30000;

function setupContactForm() {
  const form      = el('enquiry-form');
  const submitBtn = el('form-submit-btn');
  const msgOk     = el('form-success');
  const msgErr    = el('form-error');

  const loadedAt = el('form-loaded-at');
  const originEl = el('form-origin');
  if (loadedAt) loadedAt.value = String(Date.now());
  if (originEl) originEl.value = window.location.origin;

  const endpoint = (typeof C.enquiryEndpoint === 'string') ? C.enquiryEndpoint.trim() : '';
  const connected = /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(endpoint);

  const contactFallback = `Please email <a href="mailto:${C.contact.email}" style="color:inherit;text-decoration:underline;">${C.contact.email}</a>
          or <a href="https://wa.me/${C.contact.phones[0].whatsapp}" target="_blank" style="color:inherit;text-decoration:underline;">WhatsApp us</a> directly.`;

  const BTN_DEFAULT = '<i class="ti ti-send"></i> Submit Enquiry';
  let sending = false;
  let sentAndLocked = false;
  let replyTimer = null;

  function showError(html) {
    msgOk.classList.remove('show-success');
    msgErr.innerHTML = `<i class="ti ti-alert-circle" style="font-size:18px;font-style:normal;"></i> ${html}`;
    msgErr.classList.add('show-error');
  }
  function clearMessages() {
    msgOk.classList.remove('show-success');
    msgErr.classList.remove('show-error');
  }
  function resetButton() {
    submitBtn.disabled = false;
    submitBtn.innerHTML = BTN_DEFAULT;
  }

  function detailsProvided() {
    const message  = (form.querySelector('[name="message"]') || {}).value || '';
    const category = (form.querySelector('[name="productCategory"]') || {}).value || '';
    const model    = (form.querySelector('[name="model"]') || {}).value || '';
    return message.trim() !== '' || category.trim() !== '' || model.trim() !== '';
  }

  function finishSending() {
    sending = false;
    if (replyTimer) { clearTimeout(replyTimer); replyTimer = null; }
  }

  function handleReply(data) {
    finishSending();
    const code = data && data.code;

    if (data && data.ok) {
      form.reset();
      if (loadedAt) loadedAt.value = String(Date.now());
      trackEvent('generate_lead', { form_type: 'enquiry' });
      fireAdsConversion();
      clearMessages();
      msgOk.classList.add('show-success');
      // Keep the button disabled until the visitor changes something,
      // so the same enquiry can't be sent again by clicking again.
      sentAndLocked = true;
      submitBtn.disabled = true;
      submitBtn.innerHTML = '<i class="ti ti-circle-check"></i> Sent!';
      return;
    }

    trackEvent('form_submit_error', { form_type: 'enquiry', reason: code || 'unknown' });

    if (code === 'duplicate') {
      showError(`We've already received this enquiry and will be in touch soon. If you need to add details, change your message and send again.`);
      sentAndLocked = true;
      submitBtn.disabled = true;
      submitBtn.innerHTML = BTN_DEFAULT;
      return;
    }
    if (code === 'blank') {
      showError(`Please add your name, a valid email address, and a short message or product choice.`);
      resetButton();
      return;
    }
    if (code === 'rate_limited') {
      showError(`We've received several enquiries from this email address in the last hour. ${contactFallback}`);
      resetButton();
      return;
    }
    showError(`Something went wrong sending your enquiry. ${contactFallback}`);
    resetButton();
  }

  // Reply relayed by enquiry-relay.html (same origin as this page), which the
  // Apps Script loads inside the hidden iframe after processing the submission.
  window.addEventListener('message', (event) => {
    if (!sending) return;
    if (event.origin !== window.location.origin) return;
    const data = event.data;
    if (!data || typeof data !== 'object' || data.source !== 'easysmith-enquiry' || typeof data.ok !== 'boolean') return;
    handleReply(data);
  });

  // If the visitor edits anything after sending, allow another (new) enquiry.
  ['input', 'change'].forEach(evt => form.addEventListener(evt, () => {
    if (sentAndLocked && !sending) {
      sentAndLocked = false;
      resetButton();
      clearMessages();
    }
  }));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (sending || sentAndLocked) return;

    if (!connected) {
      showError(`Form not yet connected. ${contactFallback}`);
      return;
    }

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    if (!detailsProvided()) {
      showError(`Please describe what you need in the message, or choose a product category or model.`);
      const ta = form.querySelector('[name="message"]');
      if (ta) ta.focus();
      return;
    }

    clearMessages();
    sending = true;
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<i class="ti ti-loader-2" style="animation:spin 1s linear infinite;"></i> Sending...';

    form.action = endpoint;
    form.method = 'post';
    form.target = 'enquiry-sink';
    // Native submit into the hidden iframe (does not re-fire this handler).
    HTMLFormElement.prototype.submit.call(form);

    replyTimer = setTimeout(() => {
      if (!sending) return;
      finishSending();
      trackEvent('form_submit_error', { form_type: 'enquiry', reason: 'timeout' });
      showError(`We couldn't confirm your enquiry was sent. ${contactFallback}`);
      resetButton();
    }, ENQUIRY_REPLY_TIMEOUT_MS);
  });
}

window.renderContact = renderContact;
window.updateProductModels = updateProductModels;