// ═══════════════════════════════════════════════════════════════════════════
// Resources page — a "just give me the files" view of the whole site.
//
// Everything here is generated from data that already exists, so adding a
// product line or a category's photos/videos never means touching this file:
//   - Brochures      → each line's cataloguePdf / cataloguePdfLabel
//   - Photos/videos  → each category's images (see getCategoryImages in utils.js)
//   - Extra files    → OPTIONAL `resources: [{ label, file, icon }]` on a line
//                      or on a category, for datasheets, manuals, certificates
//                      etc. as and when they exist, e.g.
//                        resources: [{ label: "SMP1 Datasheet", file: "SMP1-datasheet.pdf" }]
//
// Sections start collapsed (Brochures open) and their contents are only built
// the first time they're opened, so the page stays light even with many videos.
// Clicking a photo/video opens the same fullscreen lightbox the product pages use.
// ═══════════════════════════════════════════════════════════════════════════

const collapsedResSections = new Set();
const renderedResSections = new Set();

function resSectionIds() {
  return ['brochures', ...PRODUCT_LINES.map(l => l.id)];
}

function resMediaKey(catId) { return 'res-' + catId; }

function resCountMedia(line) {
  return line.categories.reduce((n, cat) => n + getCategoryImages(cat).length, 0);
}

function resExtraDocsHTML(docs, source) {
  if (!Array.isArray(docs) || !docs.length) return '';
  return docs.map(d => `
    <a class="btn btn-ghost btn-sm" href="${d.file}" download onclick="trackEvent('resource_download', { kind: 'document', file: '${d.file}', source: '${source}' })">
      <i class="ti ${d.icon || 'ti-file-text'}"></i> ${d.label}
    </a>`).join('');
}

function resBrochuresHTML() {
  const cards = PRODUCT_LINES.filter(l => l.cataloguePdf).map(line => {
    const label = line.cataloguePdfLabel || `${line.name} Catalogue`;
    return `
      <div class="res-brochure">
        <i class="ti ti-file-type-pdf res-brochure-icon"></i>
        <div class="res-brochure-name">${label}</div>
        <div class="res-brochure-sub"><i class="ti ${line.icon || 'ti-box'}"></i> ${line.name}</div>
        <div class="res-brochure-actions">
          <a class="btn btn-orange btn-sm" href="${line.cataloguePdf}" download="${label}.pdf" onclick="trackEvent('resource_download', { kind: 'brochure', line_id: '${line.id}', source: 'resources' })"><i class="ti ti-file-download"></i> Download</a>
          <a class="btn btn-ghost btn-sm" href="${line.cataloguePdf}" target="_blank" rel="noopener"><i class="ti ti-external-link"></i> View</a>
        </div>
      </div>`;
  });

  // Only offer the combined catalogue if it's a different file from every
  // per-line brochure — otherwise the same PDF would be listed twice.
  const combinedIsDistinct = C.cataloguePdf && !PRODUCT_LINES.some(l => l.cataloguePdf === C.cataloguePdf);
  if (combinedIsDistinct) {
    const label = C.cataloguePdfLabel || 'Full Product Catalogue';
    cards.unshift(`
      <div class="res-brochure res-brochure--main">
        <i class="ti ti-books res-brochure-icon"></i>
        <div class="res-brochure-name">${label}</div>
        <div class="res-brochure-sub">All product lines</div>
        <div class="res-brochure-actions">
          <a class="btn btn-orange btn-sm" href="${C.cataloguePdf}" download="${label}.pdf" onclick="trackEvent('resource_download', { kind: 'brochure', line_id: 'all', source: 'resources' })"><i class="ti ti-file-download"></i> Download</a>
          <a class="btn btn-ghost btn-sm" href="${C.cataloguePdf}" target="_blank" rel="noopener"><i class="ti ti-external-link"></i> View</a>
        </div>
      </div>`);
  }

  if (!cards.length) {
    return `<p class="res-empty">Brochures are being prepared. <a href="contact.html?type=${encodeURIComponent('Catalogue / Documentation Request')}">Request one</a> and we'll send it through.</p>`;
  }
  return `<div class="res-brochure-grid">${cards.join('')}</div>`;
}

function resTileHTML(catId, code, src, index, photoNo, videoNo) {
  const video = isVideoSrc(src);
  const label = video ? `${code} · Video${videoNo > 1 ? ' ' + videoNo : ''}` : `${code} · Photo ${photoNo}`;
  const preview = video
    ? `<video src="${src}#t=0.1" muted playsinline preload="metadata" tabindex="-1" onerror="resTileFailed(this)"></video><span class="res-play"><i class="ti ti-player-play-filled"></i></span>`
    : `<img src="${src}" alt="${label}" loading="lazy" decoding="async" onerror="resTileFailed(this)">`;

  return `
    <div class="res-tile${video ? ' res-tile--video' : ''}">
      <button class="res-tile-media" type="button" onclick="openResourceMedia('${catId}', ${index})" aria-label="${video ? 'Play' : 'Expand'} ${label}">${preview}</button>
      <div class="res-tile-bar">
        <span>${label}</span>
        <a href="${src}" download="${src}" title="Download" aria-label="Download ${label}" onclick="trackEvent('resource_download', { kind: '${video ? 'video' : 'image'}', file: '${src}', source: 'resources' })"><i class="ti ti-download"></i></a>
      </div>
    </div>`;
}

function resCategoryHTML(line, cat) {
  const media = getCategoryImages(cat);
  const extras = resExtraDocsHTML(cat.resources, cat.id);
  if (!media.length && !extras) return '';

  galleryMediaByCategory[resMediaKey(cat.id)] = [...media];
  galleryTitleByCategory[resMediaKey(cat.id)] = cat.title;

  let photoNo = 0, videoNo = 0;
  const tiles = media.map((src, i) => {
    if (isVideoSrc(src)) videoNo++; else photoNo++;
    return resTileHTML(cat.id, cat.code, src, i, photoNo, videoNo);
  }).join('');

  return `
    <div class="res-cat" id="res-cat-${cat.id}">
      <div class="res-cat-head">
        <div class="res-cat-title"><span class="tag tag-navy">${cat.code}</span> ${cat.title}</div>
        <div class="res-cat-links">
          <a href="products.html#${cat.id}">Specs &amp; models <i class="ti ti-arrow-right"></i></a>
          <a href="contact.html?category=${encodeURIComponent(cat.id)}&message=${encodeURIComponent('I am interested in the ' + cat.title + ' range. Please advise on suitability, pricing and lead time.')}">Enquire <i class="ti ti-arrow-right"></i></a>
        </div>
      </div>
      ${extras ? `<div class="res-doc-row">${extras}</div>` : ''}
      ${media.length ? `<div class="res-media-grid">${tiles}</div>` : ''}
    </div>`;
}

function resLineBodyHTML(line) {
  const brochure = line.cataloguePdf
    ? `<a class="btn btn-navy btn-sm" href="${line.cataloguePdf}" download="${line.cataloguePdfLabel || line.name}.pdf" onclick="trackEvent('resource_download', { kind: 'brochure', line_id: '${line.id}', source: 'resources' })"><i class="ti ti-file-download"></i> ${line.cataloguePdfLabel || line.name + ' Catalogue'}</a>`
    : '';
  const docsParams = new URLSearchParams({
    type: 'Certification Documents',
    message: `I would like certification and compliance documents for the following ${line.name} model(s): `,
  });

  return `
    <div class="res-line-docs">
      ${brochure}
      ${resExtraDocsHTML(line.resources, line.id)}
      <a class="btn btn-ghost btn-sm" href="contact.html?${docsParams.toString()}"><i class="ti ti-certificate"></i> Request certificates</a>
    </div>
    ${line.categories.map(cat => resCategoryHTML(line, cat)).join('')}`;
}

function resSectionHTML(id, icon, title, meta) {
  const collapsed = collapsedResSections.has(id);
  return `
    <div class="line-section res-section${collapsed ? ' collapsed' : ''}" id="res-section-${id}">
      <button class="line-section-head" type="button" onclick="toggleResSection('${id}')" aria-expanded="${!collapsed}" aria-controls="res-body-${id}">
        <div class="line-section-title"><i class="ti ${icon}"></i> ${title}</div>
        <div class="res-head-right">
          <span class="res-meta">${meta}</span>
          <i class="ti ti-chevron-down line-section-chevron"></i>
        </div>
      </button>
      <div class="line-section-body" id="res-body-${id}"></div>
    </div>`;
}

function fillResSection(id) {
  if (renderedResSections.has(id)) return;
  const body = el('res-body-' + id);
  if (!body) return;

  if (id === 'brochures') {
    body.innerHTML = resBrochuresHTML();
  } else {
    const line = PRODUCT_LINES.find(l => l.id === id);
    if (!line) return;
    body.innerHTML = resLineBodyHTML(line);
  }
  renderedResSections.add(id);
}

function renderResources() {
  const host = el('resource-sections');
  if (!host) return;

  // Everything collapsed except Brochures.
  PRODUCT_LINES.forEach(l => collapsedResSections.add(l.id));

  const brochureCount = PRODUCT_LINES.filter(l => l.cataloguePdf).length;
  host.innerHTML =
    resSectionHTML('brochures', 'ti-file-type-pdf', 'Brochures', `${brochureCount} PDF${brochureCount === 1 ? '' : 's'}`) +
    PRODUCT_LINES.map(line => {
      const n = resCountMedia(line);
      return resSectionHTML(line.id, line.icon || 'ti-box', line.name, `${n} photo${n === 1 ? '' : 's'} &amp; videos`);
    }).join('');

  fillResSection('brochures');
  openResFromHash();
}

function toggleResSection(id) {
  const section = el('res-section-' + id);
  if (!section) return;

  const isCollapsed = collapsedResSections.has(id);
  if (isCollapsed) {
    fillResSection(id);
    collapsedResSections.delete(id);
  } else {
    collapsedResSections.add(id);
  }

  section.classList.toggle('collapsed', !isCollapsed);
  const head = section.querySelector('.line-section-head');
  if (head) head.setAttribute('aria-expanded', String(isCollapsed));
}

// resources.html#compact-mewps (a line id) opens that line's section.
function openResFromHash() {
  const id = window.location.hash.replace('#', '');
  if (!id || !resSectionIds().includes(id)) return;
  if (collapsedResSections.has(id)) toggleResSection(id);
  const section = el('res-section-' + id);
  if (section) setTimeout(() => section.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
}

function openResourceMedia(catId, index) {
  const key = resMediaKey(catId);
  if (!galleryMediaByCategory[key]) return;
  galleryIndexByCategory[key] = index;
  openMediaLightbox(key);
}

// A tile whose file can't be loaded (missing/renamed) is dropped rather than
// shown broken; a category left with nothing to show is dropped too.
function resTileFailed(node) {
  const tile = node.closest('.res-tile');
  if (!tile) return;
  const block = tile.closest('.res-cat');
  tile.remove();
  if (block && !block.querySelector('.res-tile') && !block.querySelector('.res-doc-row')) block.remove();
}

window.renderResources = renderResources;
window.toggleResSection = toggleResSection;
window.openResourceMedia = openResourceMedia;
window.resTileFailed = resTileFailed;
