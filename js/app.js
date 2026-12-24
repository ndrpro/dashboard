'use strict';

(() => {
const {
  SERVICES,
  MODULE_TOGGLES,
  CHART_DATASETS,
  ORDER_ADDONS,
  formatRupiahShort,
} = window.NDRCOMP_DATA;

const Security = window.NDRSecurity;
const WA_DISPLAY = Security?.config?.waNumberDisplay || '0813-8744-6110';

// Freeze static catalog arrays against accidental or malicious mutation
try {
  SERVICES.forEach((s) => Object.freeze(s));
  Object.freeze(SERVICES);
  Object.freeze(ORDER_ADDONS);
} catch {
  // Ignore if already frozen
}

// ============================================================================
// SAFE DOM HELPER (prevents XSS by never injecting raw HTML strings)
// ============================================================================
function createEl(tag, options = {}, children = []) {
  const node = document.createElement(tag);
  if (options.className) node.className = options.className;
  if (options.text !== undefined) node.textContent = String(options.text);
  if (options.attrs) {
    for (const [key, val] of Object.entries(options.attrs)) {
      node.setAttribute(key, String(val));
    }
  }
  if (options.dataset) {
    for (const [key, val] of Object.entries(options.dataset)) {
      node.dataset[key] = String(val);
    }
  }
  for (const child of children) {
    if (child !== null && child !== undefined) {
      node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
  }
  return node;
}

// ============================================================================
// APPLICATION STATE
// ============================================================================
const TIER_NAMES = ['Starter', 'Pro', 'Enterprise'];
const state = {
  activeView: 'beranda',
  activeServiceIdx: 0,
  activeTierIdx: 1,
  studioIdx: 0,
  catalogFilter: 'semua',
  depthValue: 78,
  modules: MODULE_TOGGLES.map((m) => ({ ...m })),
  selectedAddons: new Set(['addon-payment', 'addon-domain']),
  studioTiltDeg: 12,
  studioZoomPct: 105,
  modalServiceId: SERVICES[0].id,
};

// ============================================================================
// TOAST NOTIFICATION
// ============================================================================
let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 2800);
}

// ============================================================================
// LIVE INDONESIAN DATE
// ============================================================================
function updateLiveDate() {
  const el = document.getElementById('liveDateText');
  if (!el) return;
  try {
    const now = new Date();
    const datePart = new Intl.DateTimeFormat('id-ID', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(now);
    const timePart = new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(now);
    el.textContent = `${datePart} • ${timePart}`;
  } catch {
    el.textContent = 'Kam, 24 Des 2026';
  }
}

// ============================================================================
// NAVIGATION / VIEW SWITCHING
// ============================================================================
function switchView(viewName) {
  state.activeView = viewName;
  document.querySelectorAll('.nav-item').forEach((btn) => {
    const isActive = btn.dataset.view === viewName;
    btn.classList.toggle('active', isActive);
    if (isActive) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  });
  document.querySelectorAll('.view-panel').forEach((panel) => {
    panel.classList.toggle('active', panel.id === `view-${viewName}`);
  });
  if (viewName === 'studio') {
    updateStudioView(state.studioIdx);
    resizeCanvas(document.getElementById('studioFxCanvas'));
  } else if (viewName === 'beranda') {
    resizeCanvas(document.getElementById('heroFxCanvas'));
  }
}

// ============================================================================
// HERO 3D SHOWCASE (TABS + IMAGE CROSSFADE + HOLOGRAPHIC NODES)
// ============================================================================
function renderHeroTabs() {
  const wrap = document.getElementById('heroTabs');
  if (!wrap) return;
  wrap.replaceChildren();
  SERVICES.forEach((svc, idx) => {
    const btn = createEl(
      'button',
      {
        className: `hero-tab${idx === state.activeServiceIdx ? ' active' : ''}`,
        attrs: { type: 'button', role: 'tab', 'aria-selected': idx === state.activeServiceIdx },
      },
      [
        createEl('span', { text: svc.icon, attrs: { 'aria-hidden': 'true' } }),
        createEl('span', { text: svc.shortLabel }),
      ]
    );
    btn.addEventListener('click', () => selectHeroService(idx));
    wrap.appendChild(btn);
  });
}

function selectHeroService(idx) {
  state.activeServiceIdx = idx;
  const svc = SERVICES[idx];

  document.querySelectorAll('#heroTabs .hero-tab').forEach((tab, i) => {
    const active = i === idx;
    tab.classList.toggle('active', active);
    tab.setAttribute('aria-selected', String(active));
  });

  // Smooth image crossfade
  const img = document.getElementById('heroMainImg');
  if (img) {
    img.classList.remove('visible');
    const nextSrc = svc.image;
    const preloader = new Image();
    preloader.onload = () => {
      img.src = nextSrc;
      img.alt = `Visual 3D ${svc.title} NDRComp`;
      requestAnimationFrame(() => img.classList.add('visible'));
    };
    preloader.onerror = () => {
      img.src = 'assets/logo-n.svg';
      img.classList.add('visible');
    };
    preloader.src = nextSrc;
  }

  // Update Hero caption
  const titleEl = document.getElementById('heroTitle');
  const subEl = document.getElementById('heroSubtitle');
  if (titleEl) titleEl.textContent = svc.title;
  if (subEl) subEl.textContent = svc.subtitle;

  // Update holographic feature nodes
  const leftCol = document.getElementById('holoLeft');
  const rightCol = document.getElementById('holoRight');
  if (leftCol && rightCol) {
    leftCol.replaceChildren();
    rightCol.replaceChildren();
    svc.holoNodes.forEach((node, i) => {
      const chip = createEl(
        'button',
        { className: 'holo-node', attrs: { type: 'button' } },
        [
          createEl('span', { className: 'holo-node-ico', text: node.icon }),
          createEl('span', { text: node.label }),
        ]
      );
      chip.addEventListener('click', () => openServiceModal(svc.id));
      (i < 2 ? leftCol : rightCol).appendChild(chip);
    });
  }

  // Sync estimator dial card
  updateEstimatorDial();
  applyDepthSlider(state.depthValue);
}

// ============================================================================
// VERTICAL 3D DEPTH & LIGHTING SLIDER
// ============================================================================
function applyDepthSlider(val) {
  const num = Math.max(30, Math.min(100, Number(val) || 78));
  state.depthValue = num;
  const fill = document.getElementById('depthFill');
  const pct = document.getElementById('depthPercent');
  const slider = document.getElementById('depthSlider');
  const img = document.getElementById('heroMainImg');
  if (fill) fill.style.height = `${num}%`;
  if (pct) pct.textContent = `${num}%`;
  if (slider && Number(slider.value) !== num) slider.value = String(num);
  if (img) {
    const brightness = (0.62 + (num / 100) * 0.48).toFixed(2);
    const scale = (1.0 + ((num - 30) / 70) * 0.08).toFixed(3);
    img.style.filter = `brightness(${brightness}) saturate(${(0.95 + (num / 100) * 0.25).toFixed(2)})`;
    img.style.transform = `scale(${scale})`;
  }
}

// ============================================================================
// ESTIMATOR DIAL CARD (AMBER SEMI-CIRCLE) & PERFORMANCE GAUGE (EMERALD)
// ============================================================================
function updateEstimatorDial() {
  const svc = SERVICES[state.activeServiceIdx];
  const tierIdx = state.activeTierIdx;
  const basePrice = svc.tierPrices[tierIdx];
  const days = svc.tierDays[tierIdx];

  const sub = document.getElementById('tierSubtitle');
  const priceEl = document.getElementById('dialPrice');
  const metaEl = document.getElementById('dialMeta');
  const arc = document.getElementById('dialArcPath');
  const knob = document.getElementById('dialKnob');

  if (sub) sub.textContent = `${svc.shortLabel} • ${TIER_NAMES[tierIdx]}`;
  if (priceEl) priceEl.textContent = formatRupiahShort(basePrice);
  if (metaEl) metaEl.textContent = `⏱ Estimasi ${days} Hari Kerja`;

  // Progress ratio across 3 tiers (0.33, 0.66, 0.96)
  const ratios = [0.32, 0.64, 0.94];
  const ratio = ratios[tierIdx];
  const totalLen = 270;
  if (arc) {
    arc.style.transition = 'stroke-dashoffset 0.55s cubic-bezier(0.22, 1, 0.36, 1)';
    arc.style.strokeDashoffset = String(totalLen * (1 - ratio));
  }
  if (knob) {
    // Semi-circle center (110, 114), radius 86, angle PI -> 0
    const angle = Math.PI * (1 - ratio);
    const cx = 110 + 86 * Math.cos(angle);
    const cy = 114 - 86 * Math.sin(angle);
    knob.setAttribute('cx', cx.toFixed(1));
    knob.setAttribute('cy', cy.toFixed(1));
  }
}

function updateSecurityGauge() {
  let score = 94;
  state.modules.forEach((m) => {
    if (m.active) score += m.scoreDelta;
  });
  score = Math.min(99, score);

  const scoreEl = document.getElementById('securityScoreNum');
  const badge = document.getElementById('securityBadge');
  const arc = document.getElementById('securityArcPath');
  const lcp = document.getElementById('lcpReadout');

  if (scoreEl) scoreEl.textContent = String(score);
  if (badge) {
    badge.textContent = score >= 98 ? 'Optimal' : score >= 96 ? 'Sangat Baik' : 'Aman';
  }
  if (lcp) {
    const cloudOn = state.modules.find((m) => m.id === 'mod-cloud')?.active;
    lcp.textContent = cloudOn ? '0.6s' : '1.1s';
  }
  if (arc) {
    const maxLen = 285;
    const offset = maxLen * (1 - score / 100);
    arc.style.transition = 'stroke-dashoffset 0.6s cubic-bezier(0.22, 1, 0.36, 1)';
    arc.style.strokeDashoffset = String(offset.toFixed(1));
  }
}

// ============================================================================
// 2x2 COLORED TOGGLE CARDS
// ============================================================================
function renderModuleToggles() {
  const grid = document.getElementById('moduleToggleGrid');
  if (!grid) return;
  grid.replaceChildren();

  state.modules.forEach((mod) => {
    const card = createEl(
      'article',
      {
        className: `dash-card toggle-card toggle-card--${mod.theme}${mod.active ? ' is-on' : ''}`,
        attrs: { tabindex: '0', role: 'switch', 'aria-checked': String(mod.active), 'aria-label': mod.title },
      },
      [
        createEl('div', { className: 'toggle-top' }, [
          createEl('span', { className: 'toggle-ico', text: mod.icon }),
          createEl('span', { className: 'pill-switch', attrs: { 'aria-hidden': 'true' } }),
        ]),
        createEl('div', { className: 'toggle-body' }, [
          createEl('h4', { text: mod.title }),
          createEl('p', { text: mod.subtitle }),
        ]),
        createEl('div', { className: 'toggle-foot' }, [
          createEl('span', { text: mod.active ? mod.statusOn : mod.statusOff }),
          mod.signalBars
            ? createEl('span', { className: 'mini-signal', attrs: { 'aria-hidden': 'true' } }, [
                createEl('span', { attrs: { style: 'height:4px' } }),
                createEl('span', { attrs: { style: 'height:7px' } }),
                createEl('span', { attrs: { style: 'height:10px' } }),
                createEl('span', { attrs: { style: 'height:12px' } }),
              ])
            : createEl('span', { text: mod.active ? '● ON' : '○ OFF' }),
        ]),
      ]
    );

    const toggleAction = () => {
      mod.active = !mod.active;
      renderModuleToggles();
      updateSecurityGauge();
      showToast(`${mod.title}: ${mod.active ? 'Diaktifkan' : 'Dinonaktifkan'}`);
    };

    card.addEventListener('click', toggleAction);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        toggleAction();
      }
    });
    grid.appendChild(card);
  });
}

// ============================================================================
// BAR CHART (STATISTIK PENJUALAN)
// ============================================================================
function renderSalesChart(rangeKey = 'bulan') {
  const data = CHART_DATASETS[rangeKey] || CHART_DATASETS.bulan;
  const totalEl = document.getElementById('chartTotal');
  const unitEl = document.getElementById('chartUnit');
  const deltaEl = document.getElementById('chartDelta');
  const stage = document.getElementById('barsStage');
  if (!stage) return;

  if (totalEl) totalEl.textContent = data.total;
  if (unitEl) unitEl.textContent = data.unit;
  if (deltaEl) deltaEl.textContent = data.delta;

  const maxVal = Math.max(...data.bars.map((b) => b.value), 1);
  stage.replaceChildren();

  data.bars.forEach((bar) => {
    const heightPct = Math.max(18, Math.round((bar.value / maxVal) * 100));
    const pill = createEl('div', {
      className: 'bar-pill',
      attrs: { style: 'height: 12%;' },
    });
    const col = createEl(
      'div',
      { className: `bar-col${bar.peak ? ' peak' : ''}` },
      [
        createEl('span', { className: 'bar-tooltip', text: bar.note }),
        pill,
        createEl('span', { className: 'bar-label', text: bar.label }),
      ]
    );
    col.addEventListener('mouseenter', () => {
      stage.querySelectorAll('.bar-col').forEach((c) => c.classList.remove('peak'));
      col.classList.add('peak');
    });
    stage.appendChild(col);
    requestAnimationFrame(() => {
      pill.style.height = `${heightPct}%`;
    });
  });
}

// ============================================================================
// CATALOG VIEW (7 SERVICES WITH 3D IMAGES)
// ============================================================================
function renderCatalogFilters() {
  const wrap = document.getElementById('catalogFilters');
  if (!wrap) return;
  const groups = [
    { key: 'semua', label: 'Semua (7)' },
    { key: 'komersial', label: 'Bisnis & Custom' },
    { key: 'hospitality', label: 'Hotel & Kuliner' },
    { key: 'institusi', label: 'Institusi & Profil' },
    { key: 'media', label: 'Berita & Media' },
  ];
  wrap.replaceChildren();
  groups.forEach((g) => {
    const btn = createEl('button', {
      className: `filter-chip${state.catalogFilter === g.key ? ' active' : ''}`,
      text: g.label,
      attrs: { type: 'button' },
    });
    btn.addEventListener('click', () => {
      state.catalogFilter = g.key;
      renderCatalogFilters();
      renderServicesCatalog();
    });
    wrap.appendChild(btn);
  });
}

function renderServicesCatalog() {
  const grid = document.getElementById('servicesCatalogGrid');
  if (!grid) return;
  grid.replaceChildren();

  const list =
    state.catalogFilter === 'semua'
      ? SERVICES
      : SERVICES.filter((s) => s.group === state.catalogFilter);

  list.forEach((svc) => {
    const img = createEl('img', {
      attrs: {
        src: svc.image,
        alt: `Visual 3D ${svc.title}`,
        loading: 'lazy',
        style: 'width:100%;height:100%;object-fit:cover;display:block;transition:transform 0.55s cubic-bezier(0.22,1,0.36,1);',
      },
    });
    const visual = createEl('div', { className: 'service-visual' }, [
      img,
      createEl('div', { className: 'service-badge-row' }, [
        createEl('span', {
          className: `tag-pill${svc.hot ? ' tag-pill--hot' : ''}`,
          text: svc.hot ? '🔥 Populer' : `${svc.icon} ${svc.shortLabel}`,
        }),
        createEl('span', { className: 'tag-pill', text: `${svc.salesCount} Proyek` }),
      ]),
    ]);

    const feats = createEl(
      'ul',
      { className: 'feature-list' },
      svc.features.slice(0, 4).map((f) => createEl('li', { text: f }))
    );

    const detailBtn = createEl('button', {
      className: 'btn-ghost',
      text: 'Detail',
      attrs: { type: 'button' },
    });
    detailBtn.addEventListener('click', () => openServiceModal(svc.id));

    const orderBtn = createEl('button', {
      className: 'btn-primary',
      text: 'Pesan',
      attrs: { type: 'button' },
    });
    orderBtn.addEventListener('click', () => jumpToOrder(svc.id));

    const card = createEl('article', { className: 'dash-card service-card' }, [
      visual,
      createEl('div', { className: 'service-body' }, [
        createEl('h3', { text: svc.title }),
        createEl('p', { text: svc.subtitle }),
        feats,
        createEl('div', { className: 'service-meta-row' }, [
          createEl('div', { className: 'price-block' }, [
            createEl('small', { text: 'Mulai dari' }),
            createEl('strong', { text: formatRupiahShort(svc.basePrice) }),
          ]),
          createEl('div', { className: 'service-actions' }, [detailBtn, orderBtn]),
        ]),
      ]),
    ]);

    card.addEventListener('mouseenter', () => { img.style.transform = 'scale(1.07)'; });
    card.addEventListener('mouseleave', () => { img.style.transform = 'scale(1)'; });
    grid.appendChild(card);
  });
}

// ============================================================================
// 3D STUDIO VIEW
// ============================================================================
function renderStudioThumbs() {
  const wrap = document.getElementById('studioThumbGrid');
  if (!wrap) return;
  wrap.replaceChildren();

  SERVICES.forEach((svc, idx) => {
    const btn = createEl(
      'button',
      {
        className: `studio-thumb${idx === state.studioIdx ? ' active' : ''}`,
        attrs: { type: 'button' },
      },
      [
        createEl('span', { text: svc.icon }),
        createEl('strong', { text: svc.shortLabel }),
        createEl('small', { text: formatRupiahShort(svc.basePrice) }),
      ]
    );
    btn.addEventListener('click', () => updateStudioView(idx));
    wrap.appendChild(btn);
  });
}

function updateStudioView(idx) {
  state.studioIdx = idx;
  const svc = SERVICES[idx];
  const img = document.getElementById('studioMainImg');
  if (img) {
    img.src = svc.image;
    img.alt = `Konsep 3D ${svc.title}`;
    img.style.transform = `scale(${(state.studioZoomPct / 100).toFixed(2)})`;
  }
  const tag = document.getElementById('studioCategoryTag');
  const title = document.getElementById('studioTitle');
  const desc = document.getElementById('studioDesc');
  if (tag) tag.textContent = svc.shortLabel;
  if (title) title.textContent = `${svc.title} — ${svc.subtitle}`;
  if (desc) desc.textContent = svc.desc;

  document.querySelectorAll('#studioThumbGrid .studio-thumb').forEach((t, i) => {
    t.classList.toggle('active', i === idx);
  });
}

// ============================================================================
// ANALYTICS VIEW
// ============================================================================
function renderAnalyticsBars() {
  const wrap = document.getElementById('categoryBarsContainer');
  if (!wrap) return;
  wrap.replaceChildren();

  const fillClasses = ['', 'progress-fill--amber', 'progress-fill--violet'];
  SERVICES.forEach((svc, i) => {
    const row = createEl('div', { className: 'progress-row' }, [
      createEl('div', { className: 'progress-label' }, [
        createEl('span', { text: `${svc.icon} ${svc.title}` }),
        createEl('strong', { text: `${svc.salesCount} Proyek (${svc.demandPct}%)` }),
      ]),
      createEl('div', { className: 'progress-track' }, [
        createEl('div', {
          className: `progress-fill ${fillClasses[i % 3]}`,
          attrs: { style: `width: ${svc.demandPct * 3.1}%` },
        }),
      ]),
    ]);
    wrap.appendChild(row);
  });
}

// ============================================================================
// MODAL DETAIL
// ============================================================================
function openServiceModal(serviceId) {
  const svc = SERVICES.find((s) => s.id === serviceId) || SERVICES[0];
  state.modalServiceId = svc.id;
  document.getElementById('modalBadge').textContent = `${svc.icon} ${svc.shortLabel}`;
  document.getElementById('modalTitle').textContent = svc.title;
  document.getElementById('modalImg').src = svc.image;
  document.getElementById('modalDesc').textContent = svc.desc;
  document.getElementById('modalPrice').textContent = formatRupiahShort(svc.basePrice);

  const ul = document.getElementById('modalFeatures');
  ul.replaceChildren(...svc.features.map((f) => createEl('li', { text: f })));
  document.getElementById('detailModal').classList.add('open');
}

function closeServiceModal() {
  document.getElementById('detailModal').classList.remove('open');
}

// ============================================================================
// ORDER CALCULATOR & FORM
// ============================================================================
function initOrderForm() {
  const select = document.getElementById('orderCategory');
  const addonsWrap = document.getElementById('orderAddons');
  if (!select || !addonsWrap) return;

  select.replaceChildren(
    ...SERVICES.map((s) => createEl('option', { text: `${s.title} (${formatRupiahShort(s.basePrice)}+)`, attrs: { value: s.id } }))
  );

  addonsWrap.replaceChildren();
  ORDER_ADDONS.forEach((addon) => {
    const chip = createEl('button', {
      className: `addon-chip${state.selectedAddons.has(addon.id) ? ' selected' : ''}`,
      text: `+ ${addon.label} (${formatRupiahShort(addon.price)})`,
      attrs: { type: 'button' },
    });
    chip.addEventListener('click', () => {
      if (state.selectedAddons.has(addon.id)) {
        state.selectedAddons.delete(addon.id);
      } else {
        state.selectedAddons.add(addon.id);
      }
      chip.classList.toggle('selected');
      updateOrderSummary();
    });
    addonsWrap.appendChild(chip);
  });

  select.addEventListener('change', updateOrderSummary);
  document.getElementById('orderTier').addEventListener('change', updateOrderSummary);
  updateOrderSummary();
}

function getOrderCalculation() {
  const catId = document.getElementById('orderCategory')?.value || SERVICES[0].id;
  const tierIdx = Number(document.getElementById('orderTier')?.value ?? 1);
  const svc = SERVICES.find((s) => s.id === catId) || SERVICES[0];
  const base = svc.tierPrices[tierIdx] || svc.basePrice;
  let addonTotal = 0;
  const chosenAddons = [];
  ORDER_ADDONS.forEach((a) => {
    if (state.selectedAddons.has(a.id)) {
      addonTotal += a.price;
      chosenAddons.push(a.label);
    }
  });
  const subtotal = base + addonTotal;
  const discount = Math.round(subtotal * 0.2);
  const finalPrice = subtotal - discount;
  const duration = svc.tierDays[tierIdx] + Math.ceil(chosenAddons.length * 1.5);
  return { svc, tierName: TIER_NAMES[tierIdx], base, addonTotal, discount, finalPrice, duration, chosenAddons };
}

function updateOrderSummary() {
  const calc = getOrderCalculation();
  document.getElementById('sumCategoryTitle').textContent = calc.svc.title;
  document.getElementById('sumTierText').textContent = `Paket ${calc.tierName}`;
  document.getElementById('sumBasePrice').textContent = formatRupiahShort(calc.base);
  document.getElementById('sumAddonPrice').textContent = formatRupiahShort(calc.addonTotal);
  document.getElementById('sumDiscount').textContent = `- ${formatRupiahShort(calc.discount)}`;
  document.getElementById('sumDuration').textContent = `${calc.duration} Hari Kerja`;
  document.getElementById('sumFinalPrice').textContent = formatRupiahShort(calc.finalPrice);
}

function buildBriefText() {
  const rawName = document.getElementById('orderName').value || 'Calon Klien';
  const rawContact = document.getElementById('orderContact').value || '-';
  const rawNotes = document.getElementById('orderNotes').value || '-';
  const name = Security.sanitizeText(rawName, 80) || 'Calon Klien';
  const contact = Security.sanitizeText(rawContact, 80) || '-';
  const notes = Security.sanitizeMultiline(rawNotes, 500) || '-';
  const calc = getOrderCalculation();
  const deviceLabel = Security.deviceState?.label || 'Web';
  return [
    `Halo NDRComp, saya ingin ORDER aplikasi web:`,
    ``,
    `• Nama / Instansi: ${name}`,
    `• Kontak: ${contact}`,
    `• Layanan: ${calc.svc.title} (Paket ${calc.tierName})`,
    `• Modul Tambahan: ${calc.chosenAddons.length ? calc.chosenAddons.join(', ') : 'Tidak ada'}`,
    `• Estimasi Waktu: ${calc.duration} Hari Kerja`,
    `• Total Estimasi (Diskon 20%): ${formatRupiahShort(calc.finalPrice)}`,
    `• Catatan: ${notes}`,
    `• Perangkat: ${deviceLabel}`,
  ].join('\n');
}

function jumpToOrder(serviceId) {
  const sel = document.getElementById('orderCategory');
  if (sel) sel.value = serviceId;
  updateOrderSummary();
  closeServiceModal();
  switchView('konsultasi');
}

// ============================================================================
// GLOBAL SEARCH
// ============================================================================
function initSearch() {
  const input = document.getElementById('globalSearch');
  const box = document.getElementById('searchResults');
  if (!input || !box) return;

  input.addEventListener('input', () => {
    const query = input.value.trim().toLowerCase();
    if (!query) {
      box.classList.remove('open');
      return;
    }
    const matches = SERVICES.filter(
      (s) =>
        s.title.toLowerCase().includes(query) ||
        s.subtitle.toLowerCase().includes(query) ||
        s.features.some((f) => f.toLowerCase().includes(query))
    );
    box.replaceChildren();
    if (matches.length === 0) {
      box.appendChild(
        createEl('div', { className: 'search-result-item' }, [
          createEl('div', { className: 'search-result-meta', text: 'Tidak ditemukan. Coba: hotel, toko, cafe, berita, custom' }),
        ])
      );
    } else {
      matches.forEach((svc) => {
        const item = createEl('button', { className: 'search-result-item', attrs: { type: 'button' } }, [
          createEl('div', {}, [
            createEl('div', { className: 'search-result-title', text: `${svc.icon} ${svc.title}` }),
            createEl('div', { className: 'search-result-meta', text: svc.subtitle }),
          ]),
          createEl('span', { className: 'search-result-price', text: `${formatRupiahShort(svc.basePrice)}+` }),
        ]);
        item.addEventListener('click', () => {
          const idx = SERVICES.findIndex((x) => x.id === svc.id);
          selectHeroService(idx);
          switchView('beranda');
          box.classList.remove('open');
          input.value = '';
          openServiceModal(svc.id);
        });
        box.appendChild(item);
      });
    }
    box.classList.add('open');
  });

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.search-bar-wrap')) {
      box.classList.remove('open');
    }
  });
}

// ============================================================================
// AMBIENT 3D PARTICLE & CIRCUIT SHADER OVERLAY CANVAS
// ============================================================================
function resizeCanvas(canvas) {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function createAmbientParticles(canvasId, baseCount = 26) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  resizeCanvas(canvas);
  const budget = Security?.deviceState?.particleBudget ?? baseCount;
  const count = Math.min(baseCount, budget);
  const particles = Array.from({ length: count }, (_, i) => ({
    x: Math.random() * 900,
    y: Math.random() * 440,
    r: 1.2 + Math.random() * 2.4,
    vx: (Math.random() - 0.5) * 0.32,
    vy: -0.18 - Math.random() * 0.25,
    hue: i % 2 === 0 ? 'rgba(255, 165, 92,' : 'rgba(75, 240, 184,',
    alpha: 0.25 + Math.random() * 0.5,
  }));

  let mx = 0.5;
  let my = 0.5;
  const parent = canvas.parentElement;
  if (parent) {
    parent.addEventListener('pointermove', (e) => {
      const r = parent.getBoundingClientRect();
      mx = (e.clientX - r.left) / Math.max(r.width, 1);
      my = (e.clientY - r.top) / Math.max(r.height, 1);
    });
  }

  function tick() {
    const rect = canvas.getBoundingClientRect();
    const w = rect.width;
    const h = rect.height;
    if (w > 0 && h > 0) {
      ctx.clearRect(0, 0, w, h);

      // Soft radial spotlight aura subtle at top center
      if (canvasId === 'heroFxCanvas') {
        const grad = ctx.createRadialGradient(w * 0.48, h * 0.45, 20, w * 0.48, h * 0.45, w * 0.42);
        grad.addColorStop(0, `rgba(255, 150, 75, ${(0.045 * (state.depthValue / 100)).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      }

      // Luminous drifting bokeh particles
      const boost = state.depthValue / 100;
      particles.forEach((p) => {
        p.x += p.vx + (mx - 0.5) * 0.14;
        p.y += p.vy + (my - 0.5) * 0.08;
        if (p.y < -10) {
          p.y = h + 10;
          p.x = Math.random() * w;
        }
        if (p.x < -10) p.x = w + 10;
        if (p.x > w + 10) p.x = -10;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fillStyle = `${p.hue} ${(p.alpha * boost).toFixed(2)})`;
        ctx.fill();
      });
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// ============================================================================
// CURSOR SPOTLIGHT & 3D PARALLAX TILT EFFECT
// ============================================================================
function initModernInteractions() {
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  document.addEventListener('pointermove', (e) => {
    const card = e.target.closest('.dash-card');
    if (card) {
      const r = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${(e.clientX - r.left).toFixed(1)}px`);
      card.style.setProperty('--my', `${(e.clientY - r.top).toFixed(1)}px`);
    }
  });

  if (!prefersReduced) {
    document.querySelectorAll('.tilt-card').forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.transform = `perspective(900px) rotateX(${(-py * 5.5).toFixed(2)}deg) rotateY(${(px * 5.5).toFixed(2)}deg) translateY(-2px)`;
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });

    // Studio 3D parallax box
    const studioBox = document.getElementById('studioStageBox');
    const studioImg = document.getElementById('studioMainImg');
    if (studioBox && studioImg) {
      studioBox.addEventListener('pointermove', (e) => {
        const r = studioBox.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        const maxDeg = state.studioTiltDeg;
        const zoom = (state.studioZoomPct / 100).toFixed(2);
        studioImg.style.transform = `perspective(1000px) rotateX(${(-py * maxDeg).toFixed(2)}deg) rotateY(${(px * maxDeg).toFixed(2)}deg) scale(${zoom})`;
      });
      studioBox.addEventListener('pointerleave', () => {
        studioImg.style.transform = `scale(${(state.studioZoomPct / 100).toFixed(2)})`;
      });
    }
  }
}

// ============================================================================
// SECURITY AUDIT SIMULATOR (Powered by NDRSecurity Runtime Checks)
// ============================================================================
function initSecurityAudit() {
  const btn = document.getElementById('runAuditBtn');
  const out = document.getElementById('scanOutput');
  if (!btn || !out) return;

  btn.addEventListener('click', () => {
    const report = Security.runSecurityCheck();
    const lines = report.checks.map((c) => `${c.ok ? '[OK]' : '[!]'} ${c.text}`);
    lines.push(`✓ Skor Integritas Runtime NDRComp: ${report.score}/100 (Header produksi siap di _headers)`);
    out.textContent = 'Menjalankan pemeriksaan keamanan & perangkat...';
    let idx = 0;
    const step = setInterval(() => {
      idx += 1;
      out.textContent = lines.slice(0, idx).join('\n');
      if (idx >= lines.length) {
        clearInterval(step);
        showToast(`Audit keamanan selesai: ${report.score}/100`);
      }
    }, 170);
  });
}

// ============================================================================
// FLOATING ONLINE WHATSAPP CHAT WIDGET (Auto-opens on dashboard visit)
// ============================================================================
function initWhatsAppWidget() {
  const card = document.getElementById('waChatCard');
  const fab = document.getElementById('waFabBtn');
  const closeBtn = document.getElementById('waCloseBtn');
  const unread = document.getElementById('waUnreadBadge');
  const form = document.getElementById('waChatForm');
  const input = document.getElementById('waChatInput');
  if (!card || !fab) return;

  const setOpen = (isOpen) => {
    card.classList.toggle('open', isOpen);
    fab.setAttribute('aria-expanded', String(isOpen));
    if (isOpen && unread) {
      unread.style.display = 'none';
    }
  };

  fab.addEventListener('click', () => {
    setOpen(!card.classList.contains('open'));
  });
  closeBtn?.addEventListener('click', () => setOpen(false));

  // Quick-reply chips straight to WA 081387446110
  document.querySelectorAll('#waQuickChips .wa-chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      const rate = Security.checkRateLimit();
      if (!rate.ok) {
        showToast(rate.reason);
        return;
      }
      const msg = chip.dataset.waMsg || 'Halo NDRComp, saya ingin konsultasi aplikasi web.';
      const res = Security.openWhatsAppChat(msg);
      showToast(res.opened ? `Membuka WhatsApp ${WA_DISPLAY}...` : `Popup diblokir — silakan klik ikon WA.`);
    });
  });

  // Custom message form
  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const rawMsg = input?.value || '';
    if (Security.containsSuspiciousPayload(rawMsg)) {
      showToast('Pesan mengandung karakter tidak diizinkan.');
      return;
    }
    const cleanMsg = Security.sanitizeMultiline(rawMsg, 320);
    if (!cleanMsg) {
      showToast('Silakan tulis pesan Anda terlebih dahulu.');
      input?.focus();
      return;
    }
    const rate = Security.checkRateLimit();
    if (!rate.ok) {
      showToast(rate.reason);
      return;
    }
    Security.openWhatsAppChat(`Halo NDRComp,\n${cleanMsg}`);
    if (input) input.value = '';
    showToast(`Mengarahkan chat ke WhatsApp ${WA_DISPLAY}...`);
  });

  // Auto-open Online WA Chat greeting shortly after dashboard loads
  // Use slightly longer delay on mobile so hero content settles comfortably first
  const delayMs = Security?.deviceState?.type === 'mobile' ? 1600 : 1000;
  setTimeout(() => {
    // Only auto-open if user hasn't opened modal
    if (!document.getElementById('detailModal')?.classList.contains('open')) {
      setOpen(true);
    }
  }, delayMs);
}

// ============================================================================
// DARK / LIGHT THEME TOGGLE (Persisted via localStorage)
// ============================================================================
function initThemeToggle() {
  const btn = document.getElementById('themeToggleBtn');
  const metaTheme = document.querySelector('meta[name="theme-color"]');

  const applyTheme = (mode, announce = false) => {
    const safeMode = mode === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = safeMode;
    try {
      localStorage.setItem('ndrcomp_theme', safeMode);
    } catch {
      // Ignore storage restrictions
    }
    if (btn) {
      const isLight = safeMode === 'light';
      btn.setAttribute('aria-pressed', String(isLight));
      btn.setAttribute('aria-label', isLight ? 'Ganti ke mode gelap' : 'Ganti ke mode terang');
      btn.title = isLight ? 'Ganti ke Mode Gelap' : 'Ganti ke Mode Terang';
    }
    if (metaTheme) {
      metaTheme.setAttribute('content', safeMode === 'light' ? '#eef3f9' : '#070f18');
    }
    if (announce) {
      showToast(safeMode === 'light' ? 'Mode Terang diaktifkan ☀️' : 'Mode Gelap diaktifkan 🌙');
    }
  };

  applyTheme(document.documentElement.dataset.theme || 'dark', false);
  btn?.addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(next, true);
  });
}

// ============================================================================
// BOOTSTRAP
// ============================================================================
function init() {
  initThemeToggle();
  updateLiveDate();
  setInterval(updateLiveDate, 30000);

  // Navigation buttons
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.view));
  });
  document.querySelectorAll('[data-go-view]').forEach((btn) => {
    btn.addEventListener('click', () => switchView(btn.dataset.goView));
  });
  document.getElementById('quickCatalogBtn')?.addEventListener('click', () => switchView('layanan'));

  // Notifications popover
  const notifBtn = document.getElementById('notifBtn');
  const notifPop = document.getElementById('notifPopover');
  notifBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    const isOpen = notifPop.classList.toggle('open');
    notifBtn.setAttribute('aria-expanded', String(isOpen));
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.notif-wrapper')) {
      notifPop?.classList.remove('open');
      notifBtn?.setAttribute('aria-expanded', 'false');
    }
  });

  // Hero showcase
  renderHeroTabs();
  selectHeroService(0);
  document.getElementById('depthSlider')?.addEventListener('input', (e) => applyDepthSlider(e.target.value));
  document.getElementById('depthResetBtn')?.addEventListener('click', () => {
    applyDepthSlider(78);
    showToast('Pencahayaan 3D direset ke 78%');
  });
  document.getElementById('holoHubBtn')?.addEventListener('click', () => openServiceModal(SERVICES[state.activeServiceIdx].id));
  document.getElementById('openDemoBtn')?.addEventListener('click', () => openServiceModal(SERVICES[state.activeServiceIdx].id));

  // Fullscreen toggle
  document.getElementById('fullscreenBtn')?.addEventListener('click', async () => {
    const hero = document.getElementById('heroShowcase');
    try {
      if (!document.fullscreenElement && hero?.requestFullscreen) {
        await hero.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else {
        openServiceModal(SERVICES[state.activeServiceIdx].id);
      }
    } catch {
      openServiceModal(SERVICES[state.activeServiceIdx].id);
    }
  });

  // Estimator dial buttons
  document.getElementById('tierMinus')?.addEventListener('click', () => {
    state.activeTierIdx = Math.max(0, state.activeTierIdx - 1);
    updateEstimatorDial();
  });
  document.getElementById('tierPlus')?.addEventListener('click', () => {
    state.activeTierIdx = Math.min(2, state.activeTierIdx + 1);
    updateEstimatorDial();
  });

  // Module toggles & performance gauge
  renderModuleToggles();
  updateSecurityGauge();

  // Sales chart
  renderSalesChart('bulan');
  document.getElementById('chartRangeSelect')?.addEventListener('change', (e) => {
    renderSalesChart(e.target.value);
  });

  // Catalog view
  renderCatalogFilters();
  renderServicesCatalog();

  // Studio view
  renderStudioThumbs();
  updateStudioView(0);
  document.getElementById('studioTiltRange')?.addEventListener('input', (e) => {
    state.studioTiltDeg = Number(e.target.value);
    document.getElementById('studioTiltVal').textContent = `${state.studioTiltDeg}°`;
  });
  document.getElementById('studioZoomRange')?.addEventListener('input', (e) => {
    state.studioZoomPct = Number(e.target.value);
    document.getElementById('studioZoomVal').textContent = `${state.studioZoomPct}%`;
    document.getElementById('studioMainImg').style.transform = `scale(${(state.studioZoomPct / 100).toFixed(2)})`;
  });
  document.getElementById('studioOrderBtn')?.addEventListener('click', () => jumpToOrder(SERVICES[state.studioIdx].id));
  document.getElementById('studioModalBtn')?.addEventListener('click', () => openServiceModal(SERVICES[state.studioIdx].id));

  // Analytics & Security
  renderAnalyticsBars();
  initSecurityAudit();

  // Order calculator form -> Secured validation + direct WhatsApp 081387446110
  initOrderForm();
  document.getElementById('orderForm')?.addEventListener('submit', (e) => {
    e.preventDefault();

    // Anti-bot honeypot trap check
    const trap = document.getElementById('companyWebsiteTrap');
    if (trap && trap.value.trim() !== '') {
      showToast('Permintaan ditolak oleh sistem keamanan.');
      return;
    }

    const rawName = document.getElementById('orderName').value;
    const rawContact = document.getElementById('orderContact').value;
    const rawNotes = document.getElementById('orderNotes').value;

    if (
      Security.containsSuspiciousPayload(rawName) ||
      Security.containsSuspiciousPayload(rawContact) ||
      Security.containsSuspiciousPayload(rawNotes)
    ) {
      showToast('Input mengandung karakter/skrip yang tidak diizinkan.');
      return;
    }

    const name = Security.sanitizeText(rawName, 80);
    const contact = Security.sanitizeText(rawContact, 80);
    if (!name || name.length < 2) {
      showToast('Mohon isi Nama Lengkap / Instansi dengan benar.');
      document.getElementById('orderName').focus();
      return;
    }
    if (!Security.isValidContact(contact)) {
      showToast('Mohon isi nomor WhatsApp atau Email yang valid.');
      document.getElementById('orderContact').focus();
      return;
    }

    const rate = Security.checkRateLimit();
    if (!rate.ok) {
      showToast(rate.reason);
      return;
    }

    const brief = buildBriefText();
    const waUrl = Security.buildWhatsAppUrl(brief);
    const conf = document.getElementById('orderConfirmation');
    const waLink = document.getElementById('waDirectOrderLink');

    if (conf) {
      conf.style.display = 'block';
      conf.textContent = `✓ Order siap dikirim ke WhatsApp ${WA_DISPLAY}!\n\n${brief}`;
    }
    if (waLink) {
      waLink.href = waUrl;
      waLink.style.display = 'inline-flex';
    }

    const res = Security.openWhatsAppChat(brief);
    showToast(
      res.opened
        ? `Mengarahkan order ke WhatsApp ${WA_DISPLAY}!`
        : `Order siap! Klik tombol "Buka Chat WhatsApp".`
    );
  });
  document.getElementById('copyBriefBtn')?.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(buildBriefText());
      showToast('Ringkasan penawaran disalin ke clipboard!');
    } catch {
      showToast('Klik "Kirim Order via WhatsApp" untuk membuat ringkasan.');
    }
  });

  // Modal controls
  document.getElementById('modalCloseBtn')?.addEventListener('click', closeServiceModal);
  document.getElementById('modalCloseSecondary')?.addEventListener('click', closeServiceModal);
  document.getElementById('modalOrderBtn')?.addEventListener('click', () => jumpToOrder(state.modalServiceId));
  document.getElementById('modalWaBtn')?.addEventListener('click', () => {
    const svc = SERVICES.find((s) => s.id === state.modalServiceId) || SERVICES[0];
    const msg = `Halo NDRComp, saya tertarik dengan layanan *${svc.title}* (mulai ${formatRupiahShort(svc.basePrice)}). Boleh info detail & estimasi?`;
    Security.openWhatsAppChat(msg);
    showToast(`Membuka chat WhatsApp ${WA_DISPLAY}...`);
  });
  document.getElementById('detailModal')?.addEventListener('click', (e) => {
    if (e.target.id === 'detailModal') closeServiceModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeServiceModal();
  });

  // Search, WhatsApp Online Widget, particles, tilt & resize
  initSearch();
  initWhatsAppWidget();
  initModernInteractions();
  createAmbientParticles('heroFxCanvas', 28);
  createAmbientParticles('studioFxCanvas', 24);
  window.addEventListener('resize', () => {
    resizeCanvas(document.getElementById('heroFxCanvas'));
    resizeCanvas(document.getElementById('studioFxCanvas'));
  });
}

document.addEventListener('DOMContentLoaded', init);
})();
