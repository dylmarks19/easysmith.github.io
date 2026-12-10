function footerHTML() {
  // VAT line: shown only once company.vatNumber (or company.vatStatus) is set in site-config.js.
  const vatText = C.company.vatNumber ? `VAT no. ${C.company.vatNumber}` : (C.company.vatStatus || '');
  const vatLine = vatText
    ? `<li>${vatText}</li>`
    : '<!-- VAT number/status not set yet: add company.vatNumber or company.vatStatus in site-config.js -->';
  const companyDetails = `<ul class="footer-co">
          ${C.company.regNumber ? `<li>Reg. no. ${C.company.regNumber}</li>` : ''}
          ${C.contact.address ? `<li>${C.contact.address}</li>` : ''}
          ${vatLine}
        </ul>`;
  const badgesMarkup = Array.isArray(C.footerBadges) && C.footerBadges.length
    ? `<div class="footer-badges">${C.footerBadges.map(b=>`<span class="fbadge">${b}</span>`).join('')}</div>`
    : '';

  return `
    <div class="footer-top">
      <div class="footer-brand">
        <div class="fl"><img src="easysmith-logo-2.png" alt="Easysmith" width="200" height="75" style="height:75px; width:auto; vertical-align:middle;"></div>
        <div class="ft">${C.company.name} ${C.company.legalSuffix}</div>
        <p>South Africa's industrial equipment specialists. Standard models, delivered nationwide.</p>
        ${companyDetails}
      </div>
      <div class="footer-col"><h4 aria-level="2">Equipment</h4><ul>
        <li><a href="/products">Featured Models</a></li>
        <li><a href="/products">Full Catalogue</a></li>
        <li><a href="/resources">Resources &amp; Downloads</a></li>
        <li><a href="/guide">Selection Guide</a></li>
        <li><a href="/contact">Custom / Bespoke</a></li>
      </ul></div>
      <div class="footer-col"><h4 aria-level="2">Company</h4><ul>
        <li><a href="/offering">Our Offering</a></li>
        <li><a href="/certifications">Certifications</a></li>
        <li><a href="/contact">Contact Us</a></li>
      </ul></div>
      <div class="footer-col"><h4 aria-level="2">Contact</h4><ul>
        ${C.contact.phones.map(p=>`<li><a href="tel:${p.display.replace(/\s/g,'')}">${p.display}</a> <span style="color:var(--text-muted);font-size:12px;">(${p.label})</span></li>`).join('')}
        <li><a href="mailto:${C.contact.email}">${C.contact.email}</a></li>
        <li><a>${C.contact.hoursWeekday}</a></li>
      </ul></div>
    </div>
    <div class="footer-bottom">
      <div class="footer-copy">&copy; ${copyrightYear()} ${C.company.name} ${C.company.legalSuffix}. All rights reserved.</div>
      <div class="footer-legal"><a href="/privacy">Privacy notice</a></div>
      ${badgesMarkup}
    </div>`;
}

function renderFooters() {
  const f = el('footer');
  if (f) f.innerHTML = footerHTML();
}

window.footerHTML = footerHTML;
window.renderFooters = renderFooters;
