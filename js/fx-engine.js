'use strict';

/**
 * NDRComp High-Impact Visual Effects Engine
 * Pure vanilla Canvas/SVG — zero external dependencies, CSP-safe, 60fps & eco-aware.
 * Features:
 *  - Real-time cursor Border Spotlight + 3D Perspective Tilt Glare
 *  - Interactive 3D Live Sales Globe with real-time Pulse Ripples
 *  - Elastic Morphing SVG Revenue Line Chart (Gradient Area Fill + Neon Glow)
 *  - Milestone Confetti celebration burst
 *  - Command Palette (Ctrl+K / Cmd+K) with invoice search & instant navigation
 *  - Shared Element FLIP Modal Transition (Magic Move)
 */
(() => {
  const prefersReduced = () =>
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Safe DOM element builder
  function el(tag, opts = {}, children = []) {
    const node = document.createElement(tag);
    if (opts.className) node.className = opts.className;
    if (opts.text !== undefined) node.textContent = String(opts.text);
    if (opts.attrs) {
      for (const [k, v] of Object.entries(opts.attrs)) {
        node.setAttribute(k, String(v));
      }
    }
    for (const c of children) {
      if (c !== null && c !== undefined) {
        node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
      }
    }
    return node;
  }

  // --------------------------------------------------------------------------
  // 1. REAL-TIME BORDER SPOTLIGHT + 3D TILT GLARE
  // --------------------------------------------------------------------------
  function initSpotlightAndGlare() {
    let rafId = null;
    let lastEvent = null;

    const handleMove = () => {
      rafId = null;
      const e = lastEvent;
      if (!e) return;
      const card = e.target.closest?.('.dash-card');
      if (!card) return;
      const r = card.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      card.style.setProperty('--mx', `${x.toFixed(1)}px`);
      card.style.setProperty('--my', `${y.toFixed(1)}px`);

      if (!prefersReduced() && card.classList.contains('tilt-card')) {
        const px = x / Math.max(r.width, 1);
        const py = y / Math.max(r.height, 1);
        card.style.setProperty('--gx', `${(px * 100).toFixed(1)}%`);
        card.style.setProperty('--gy', `${(py * 100).toFixed(1)}%`);
        card.style.setProperty('--glare-o', '1');
      }
    };

    document.addEventListener(
      'pointermove',
      (e) => {
        lastEvent = e;
        if (!rafId) rafId = requestAnimationFrame(handleMove);
      },
      { passive: true }
    );

    // Ensure glare fades cleanly on pointerleave
    document.querySelectorAll('.tilt-card').forEach((card) => {
      if (!card.querySelector('.card-glare')) {
        card.appendChild(el('span', { className: 'card-glare', attrs: { 'aria-hidden': 'true' } }));
      }
      card.addEventListener('pointerleave', () => {
        card.style.setProperty('--glare-o', '0');
      });
    });
  }

  // --------------------------------------------------------------------------
  // 2. MILESTONE CONFETTI & SHIMMER CELEBRATION
  // --------------------------------------------------------------------------
  let confettiRunning = false;
  function fireMilestoneConfetti(originEl) {
    if (prefersReduced()) return;
    let canvas = document.getElementById('confettiCanvas');
    if (!canvas) {
      canvas = el('canvas', {
        attrs: { id: 'confettiCanvas', 'aria-hidden': 'true' },
        className: 'confetti-canvas',
      });
      document.body.appendChild(canvas);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let ox = w * 0.5;
    let oy = h * 0.4;
    if (originEl?.getBoundingClientRect) {
      const r = originEl.getBoundingClientRect();
      ox = r.left + r.width / 2;
      oy = r.top + r.height / 2;
    }

    const palette = ['#ffb36e', '#ff7e33', '#4bf0b8', '#5be0ff', '#b197fc', '#ffe066', '#ffffff'];
    const count = window.innerWidth < 640 ? 48 : 88;
    const pieces = Array.from({ length: count }, (_, i) => {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const speed = 4.2 + Math.random() * 8.5;
      return {
        x: ox + (Math.random() - 0.5) * 32,
        y: oy + (Math.random() - 0.5) * 16,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.5,
        size: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.28,
        color: palette[i % palette.length],
        shape: i % 3,
        life: 1,
        decay: 0.008 + Math.random() * 0.009,
      };
    });

    confettiRunning = true;
    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      for (const p of pieces) {
        if (p.life <= 0) continue;
        alive += 1;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22; // gentle gravity
        p.vx *= 0.99;
        p.rot += p.vrot;
        p.life -= p.decay;

        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 0) {
          ctx.fillRect(-p.size, -p.size * 0.45, p.size * 2, p.size * 0.9);
        } else if (p.shape === 1) {
          ctx.beginPath();
          ctx.arc(0, 0, p.size * 0.65, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Diamond sparkle
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.lineTo(p.size * 0.65, 0);
          ctx.lineTo(0, p.size);
          ctx.lineTo(-p.size * 0.65, 0);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
      if (alive > 0) {
        requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, w, h);
        confettiRunning = false;
      }
    };
    if (!confettiRunning) return;
    requestAnimationFrame(draw);
  }

  // --------------------------------------------------------------------------
  // 3. INTERACTIVE 3D LIVE SALES GLOBE (Orthographic Sphere + Pulse Ripples)
  // --------------------------------------------------------------------------
  const SALES_HUBS = Object.freeze([
    { name: 'Jakarta', project: 'E-Commerce Retail', amount: 'Rp 14,5jt', lat: -6.2, lon: 106.8, color: '#ff8a42' },
    { name: 'Bali', project: 'Villa Booking Engine', amount: 'Rp 11,5jt', lat: -8.4, lon: 115.2, color: '#4bf0b8' },
    { name: 'Surabaya', project: 'POS Cafe Multi-Outlet', amount: 'Rp 6,8jt', lat: -7.3, lon: 112.7, color: '#5be0ff' },
    { name: 'Bandung', project: 'Company Profile Pro', amount: 'Rp 5,8jt', lat: -6.9, lon: 107.6, color: '#b197fc' },
    { name: 'Medan', project: 'Portal Berita Daerah', amount: 'Rp 8,2jt', lat: 3.6, lon: 98.7, color: '#ff9b52' },
    { name: 'Makassar', project: 'Sistem Organisasi', amount: 'Rp 8,9jt', lat: -5.1, lon: 119.4, color: '#4bf0b8' },
    { name: 'Singapura', project: 'Custom SaaS API', amount: 'Rp 34,0jt', lat: 1.35, lon: 103.8, color: '#5be0ff' },
    { name: 'Tokyo', project: 'Web Profile Corporate', amount: 'Rp 18,5jt', lat: 35.7, lon: 139.7, color: '#b197fc' },
    { name: 'Sydney', project: 'Boutique Resort App', amount: 'Rp 21,0jt', lat: -33.9, lon: 151.2, color: '#4bf0b8' },
    { name: 'London', project: 'Media Dashboard', amount: 'Rp 24,5jt', lat: 51.5, lon: -0.12, color: '#ff8a42' },
  ]);

  function initSalesGlobe() {
    const canvas = document.getElementById('salesGlobeCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const feedEl = document.getElementById('globeLiveFeed');
    const countEl = document.getElementById('globeLiveCount');

    // Precompute sphere surface dots (Fibonacci lattice)
    const dotCount = window.innerWidth < 640 ? 220 : 340;
    const dots = [];
    const golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < dotCount; i += 1) {
      const y = 1 - (i / (dotCount - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = golden * i;
      dots.push({ x: Math.cos(theta) * r, y, z: Math.sin(theta) * r });
    }

    const toXYZ = (lat, lon) => {
      const la = (lat * Math.PI) / 180;
      const lo = (lon * Math.PI) / 180;
      return {
        x: Math.cos(la) * Math.cos(lo),
        y: Math.sin(la),
        z: Math.cos(la) * Math.sin(lo),
      };
    };

    const hubs = SALES_HUBS.map((h) => ({ ...h, pos: toXYZ(h.lat, h.lon) }));
    const ripples = [];
    let rotY = -1.85; // Start facing Indonesia / Asia-Pacific
    let rotX = 0.25;
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let txTotal = 148;
    let hubCursor = 0;

    const resize = () => {
      const r = canvas.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize, { passive: true });

    canvas.addEventListener('pointerdown', (e) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      canvas.setPointerCapture?.(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      rotY += (e.clientX - lastX) * 0.008;
      rotX = Math.max(-0.85, Math.min(0.85, rotX + (e.clientY - lastY) * 0.006));
      lastX = e.clientX;
      lastY = e.clientY;
    });
    canvas.addEventListener('pointerup', () => { dragging = false; });
    canvas.addEventListener('pointercancel', () => { dragging = false; });

    function project(p, cx, cy, rad) {
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const x1 = p.x * cosY - p.z * sinY;
      const z1 = p.x * sinY + p.z * cosY;
      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const y2 = p.y * cosX - z1 * sinX;
      const z2 = p.y * sinX + z1 * cosX;
      return { sx: cx + x1 * rad, sy: cy - y2 * rad, z: z2 };
    }

    function pushRipple(hub) {
      ripples.push({ hub, r: 0, alpha: 1 });
      if (ripples.length > 10) ripples.shift();
      txTotal += 1;
      if (countEl) countEl.textContent = String(txTotal);
      if (feedEl) {
        const row = el('div', { className: 'globe-tx-item' }, [
          el('span', { className: 'globe-tx-dot', attrs: { style: `background:${hub.color};box-shadow:0 0 8px ${hub.color}` } }),
          el('div', { className: 'globe-tx-info' }, [
            el('strong', { text: `${hub.name} • ${hub.project}` }),
            el('span', { text: 'Baru saja • Transaksi terverifikasi' }),
          ]),
          el('em', { text: hub.amount }),
        ]);
        feedEl.prepend(row);
        while (feedEl.children.length > 4) feedEl.lastChild.remove();
      }
    }

    // Seed initial live ripples
    pushRipple(hubs[0]);
    pushRipple(hubs[1]);
    pushRipple(hubs[2]);
    setInterval(() => {
      hubCursor = (hubCursor + 1) % hubs.length;
      pushRipple(hubs[hubCursor]);
    }, 3400);

    document.getElementById('simulateSaleBtn')?.addEventListener('click', () => {
      hubCursor = (hubCursor + 1) % hubs.length;
      const h = hubs[hubCursor];
      pushRipple(h);
      if (window.NDRAppActions?.toast) {
        window.NDRAppActions.toast(`Transaksi masuk: ${h.name} — ${h.project} (${h.amount})`);
      }
    });

    function frame() {
      const r = canvas.getBoundingClientRect();
      const w = r.width;
      const h = r.height;
      if (w > 20 && h > 20) {
        const isLight = document.documentElement.dataset.theme === 'light';
        ctx.clearRect(0, 0, w, h);
        const cx = w / 2;
        const cy = h / 2;
        const rad = Math.min(w, h) * 0.42;

        if (!dragging && !prefersReduced()) rotY += 0.0038;

        // Ambient sphere halo
        const halo = ctx.createRadialGradient(cx, cy, rad * 0.65, cx, cy, rad * 1.18);
        halo.addColorStop(0, isLight ? 'rgba(30, 167, 201, 0.16)' : 'rgba(43, 214, 163, 0.22)');
        halo.addColorStop(0.6, isLight ? 'rgba(255, 138, 66, 0.08)' : 'rgba(255, 126, 51, 0.1)');
        halo.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(cx, cy, rad * 1.18, 0, Math.PI * 2);
        ctx.fill();

        // Sphere outline ring
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.strokeStyle = isLight ? 'rgba(16, 48, 82, 0.16)' : 'rgba(91, 224, 255, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // Latitude / longitude dotted mesh
        for (const d of dots) {
          const p = project(d, cx, cy, rad);
          const vis = (p.z + 1) / 2;
          if (vis < 0.2) continue;
          ctx.fillStyle = isLight
            ? `rgba(18, 64, 108, ${(vis * 0.34).toFixed(2)})`
            : `rgba(110, 220, 255, ${(vis * 0.36).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, 1 + vis * 1.05, 0, Math.PI * 2);
          ctx.fill();
        }

        // Hub arcs between Jakarta and active nodes
        const origin = project(hubs[0].pos, cx, cy, rad);
        hubs.slice(1, 7).forEach((hb) => {
          const dest = project(hb.pos, cx, cy, rad);
          if (dest.z > -0.15 && origin.z > -0.2) {
            ctx.beginPath();
            ctx.moveTo(origin.sx, origin.sy);
            const mx = (origin.sx + dest.sx) / 2;
            const my = (origin.sy + dest.sy) / 2 - 22;
            ctx.quadraticCurveTo(mx, my, dest.sx, dest.sy);
            ctx.strokeStyle = isLight ? 'rgba(234, 93, 28, 0.24)' : 'rgba(255, 165, 92, 0.26)';
            ctx.lineWidth = 1;
            ctx.stroke();
          }
        });

        // Hub nodes
        hubs.forEach((hb) => {
          const p = project(hb.pos, cx, cy, rad);
          if (p.z < -0.1) return;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, 3.6, 0, Math.PI * 2);
          ctx.fillStyle = hb.color;
          ctx.fill();
        });

        // Live Pulse Ripples
        for (let i = ripples.length - 1; i >= 0; i -= 1) {
          const rp = ripples[i];
          rp.r += 0.55;
          rp.alpha -= 0.015;
          if (rp.alpha <= 0) {
            ripples.splice(i, 1);
            continue;
          }
          const p = project(rp.hub.pos, cx, cy, rad);
          if (p.z < -0.1) continue;
          ctx.beginPath();
          ctx.arc(p.sx, p.sy, rp.r, 0, Math.PI * 2);
          ctx.strokeStyle = rp.hub.color;
          ctx.globalAlpha = rp.alpha;
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  // --------------------------------------------------------------------------
  // 4. MORPHING GLOWING REVENUE LINE CHART (Gradient Area Fill + Neon Shadow)
  // --------------------------------------------------------------------------
  const TREND_DATA = Object.freeze({
    harian: {
      kpi: 'Rp 18,4jt',
      delta: '↑ 22% vs kemarin',
      labels: ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00'],
      values: [14, 28, 22, 46, 38, 64, 58],
    },
    mingguan: {
      kpi: 'Rp 96,2jt',
      delta: '↑ 28% minggu ini',
      labels: ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'],
      values: [26, 42, 34, 62, 54, 78, 72],
    },
    bulanan: {
      kpi: 'Rp 342jt',
      delta: '↑ 34% bulan ini',
      labels: ['Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'],
      values: [30, 44, 38, 76, 56, 84, 92],
    },
    tahunan: {
      kpi: 'Rp 2,84M',
      delta: '↑ 64% YoY',
      labels: ['2020', '2021', '2022', '2023', '2024', '2025', '2026'],
      values: [16, 26, 40, 52, 68, 80, 96],
    },
  });

  function smoothPath(pts) {
    if (pts.length < 2) return '';
    let d = `M ${pts[0].x.toFixed(1)},${pts[0].y.toFixed(1)}`;
    for (let i = 0; i < pts.length - 1; i += 1) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)}`;
    }
    return d;
  }

  function initMorphingChart() {
    const linePath = document.getElementById('morphLinePath');
    const areaPath = document.getElementById('morphAreaPath');
    const dotsGroup = document.getElementById('morphDotsGroup');
    const labelsWrap = document.getElementById('morphLabelsRow');
    const kpiEl = document.getElementById('morphKpiValue');
    const deltaEl = document.getElementById('morphKpiDelta');
    const pills = document.querySelectorAll('#morphRangePills .filter-chip');
    if (!linePath || !areaPath || !dotsGroup || !labelsWrap) return;

    const W = 620;
    const H = 200;
    const padX = 20;
    const padTop = 22;
    const padBot = 16;

    const valsToPts = (vals) =>
      vals.map((v, i) => ({
        x: padX + (i / (vals.length - 1)) * (W - padX * 2),
        y: padTop + (1 - v / 100) * (H - padTop - padBot),
      }));

    let currentVals = [...TREND_DATA.bulanan.values];
    let animRaf = null;

    const renderFrame = (vals, labels) => {
      const pts = valsToPts(vals);
      const lineD = smoothPath(pts);
      const areaD = `${lineD} L ${pts[pts.length - 1].x.toFixed(1)},${H} L ${pts[0].x.toFixed(1)},${H} Z`;
      linePath.setAttribute('d', lineD);
      areaPath.setAttribute('d', areaD);

      dotsGroup.replaceChildren(
        ...pts.map((pt, i) => {
          const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
          c.setAttribute('cx', pt.x.toFixed(1));
          c.setAttribute('cy', pt.y.toFixed(1));
          c.setAttribute('r', i === pts.length - 1 ? '5.5' : '4');
          c.setAttribute('class', i === pts.length - 1 ? 'morph-dot morph-dot--peak' : 'morph-dot');
          return c;
        })
      );

      if (labels) {
        labelsWrap.replaceChildren(...labels.map((lb) => el('span', { text: lb })));
      }
    };

    const morphTo = (key) => {
      const targetData = TREND_DATA[key] || TREND_DATA.bulanan;
      const startVals = [...currentVals];
      const endVals = targetData.values;
      if (kpiEl) kpiEl.textContent = targetData.kpi;
      if (deltaEl) deltaEl.textContent = targetData.delta;
      pills.forEach((p) => p.classList.toggle('active', p.dataset.range === key));

      cancelAnimationFrame(animRaf);
      if (prefersReduced()) {
        currentVals = [...endVals];
        renderFrame(currentVals, targetData.labels);
        return;
      }

      const startTime = performance.now();
      const duration = 680;
      const easeOutBack = (t) => {
        const c1 = 1.15;
        const c3 = c1 + 1;
        return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
      };

      const step = (now) => {
        const rawT = Math.min(1, (now - startTime) / duration);
        const k = easeOutBack(rawT);
        currentVals = startVals.map((s, i) => Math.max(4, Math.min(100, s + (endVals[i] - s) * k)));
        renderFrame(currentVals, rawT < 0.15 ? null : targetData.labels);
        if (rawT < 1) {
          animRaf = requestAnimationFrame(step);
        } else {
          currentVals = [...endVals];
          renderFrame(currentVals, targetData.labels);
        }
      };
      animRaf = requestAnimationFrame(step);
    };

    pills.forEach((btn) => {
      btn.addEventListener('click', () => morphTo(btn.dataset.range));
    });
    renderFrame(currentVals, TREND_DATA.bulanan.labels);
  }

  // --------------------------------------------------------------------------
  // 5. DAILY TARGET GAMIFICATION + CONFETTI TRIGGER
  // --------------------------------------------------------------------------
  function initMilestoneTarget() {
    const btn = document.getElementById('celebrateTargetBtn');
    const bar = document.getElementById('dailyTargetFill');
    const label = document.getElementById('dailyTargetLabel');
    const card = document.getElementById('salesChartCard');
    if (!btn || !bar || !label) return;

    let celebrated = false;
    btn.addEventListener('click', () => {
      celebrated = !celebrated;
      if (celebrated) {
        bar.style.width = '100%';
        bar.classList.add('is-complete');
        label.textContent = '🎉 100% Target Tercapai!';
        btn.textContent = 'Rayakan Lagi';
        fireMilestoneConfetti(card || btn);
        card?.classList.add('milestone-glow');
        setTimeout(() => card?.classList.remove('milestone-glow'), 1800);
        window.NDRAppActions?.toast?.('Selamat! Target harian 100% tercapai 🎉');
      } else {
        bar.style.width = '100%';
        fireMilestoneConfetti(card || btn);
        window.NDRAppActions?.toast?.('Woohoo! Target penjualan hari ini tembus 100%!');
      }
    });

    // Subtle celebration toast when page hits 100% milestone via module switch
    window.NDRFireConfetti = fireMilestoneConfetti;
  }

  // --------------------------------------------------------------------------
  // 6. SHARED ELEMENT TRANSITION (FLIP MAGIC MOVE FOR DETAIL MODAL)
  // --------------------------------------------------------------------------
  function playFlipModalOpen(modalEl, sourceEl) {
    const card = modalEl?.querySelector('.modal-card');
    if (!card || !sourceEl || prefersReduced()) return;
    try {
      const from = sourceEl.getBoundingClientRect();
      const to = card.getBoundingClientRect();
      if (!from.width || !to.width) return;
      const dx = from.left + from.width / 2 - (to.left + to.width / 2);
      const dy = from.top + from.height / 2 - (to.top + to.height / 2);
      const sx = Math.max(0.28, Math.min(0.85, from.width / to.width));
      const sy = Math.max(0.28, Math.min(0.85, from.height / to.height));

      card.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, opacity: 0.35, borderRadius: '26px' },
          { transform: 'translate(0px, 0px) scale(1, 1)', opacity: 1, borderRadius: '26px' },
        ],
        { duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    } catch {
      // Fallback to standard CSS animation
    }
  }

  // --------------------------------------------------------------------------
  // 7. COMMAND PALETTE (Ctrl+K / Cmd+K) — Fast Jump & Invoice Search
  // --------------------------------------------------------------------------
  const SAMPLE_INVOICES = Object.freeze([
    { code: 'INV-2026-104', client: 'Butik Lumiere Jakarta', service: 'Bisnis & Toko', amount: 'Rp 7,5jt', status: 'Lunas' },
    { code: 'INV-2026-108', client: 'Villa Seminyak Sanctuary', service: 'Hotel & Villa', amount: 'Rp 11,5jt', status: 'Proses' },
    { code: 'INV-2026-112', client: 'Kopi Senja Bandung', service: 'Restoran & Cafe', amount: 'Rp 6,8jt', status: 'Lunas' },
    { code: 'INV-2026-115', client: 'Media Nusantara News', service: 'Portal Berita', amount: 'Rp 8,2jt', status: 'Lunas' },
  ]);

  function initCommandPalette() {
    const backdrop = document.getElementById('cmdPalette');
    const input = document.getElementById('cmdInput');
    const listEl = document.getElementById('cmdList');
    const triggerBtn = document.getElementById('cmdOpenHint');
    if (!backdrop || !input || !listEl) return;

    let activeIndex = 0;
    let currentItems = [];

    const buildCommands = () => {
      const actions = window.NDRAppActions || {};
      const services = window.NDRCOMP_DATA?.SERVICES || [];
      const base = [
        { icon: '🏠', title: 'Buka Beranda Dashboard', meta: 'Navigasi', key: 'beranda', run: () => actions.switchView?.('beranda') },
        { icon: '🧩', title: 'Katalog 7 Layanan Aplikasi Web', meta: 'Navigasi', key: 'layanan', run: () => actions.switchView?.('layanan') },
        { icon: '🧊', title: 'Buka 3D Concept Studio', meta: 'Navigasi', key: '3d studio', run: () => actions.switchView?.('studio') },
        { icon: '📊', title: 'Analitik Penjualan & Performa', meta: 'Laporan', key: 'analitik laporan performa', run: () => actions.switchView?.('analitik') },
        { icon: '🛡️', title: 'Keamanan Berlapis & Kecepatan', meta: 'Security', key: 'keamanan security ssl waf', run: () => actions.switchView?.('keamanan') },
        { icon: '🧮', title: 'Kalkulator & Order ke WhatsApp', meta: 'Order', key: 'order harga kalkulator wa', run: () => actions.switchView?.('konsultasi') },
        { icon: '🌗', title: 'Ganti Mode Gelap / Terang', meta: 'Tema', key: 'dark light tema gelap terang', run: () => document.getElementById('themeToggleBtn')?.click() },
        { icon: '🎉', title: 'Rayakan Target 100% (Confetti)', meta: 'Aksi', key: 'confetti target perayaan', run: () => { actions.switchView?.('beranda'); setTimeout(() => fireMilestoneConfetti(document.getElementById('salesChartCard')), 120); } },
        { icon: '💬', title: 'Chat Online WhatsApp 0813-8744-6110', meta: 'WhatsApp', key: 'wa whatsapp chat admin', run: () => window.NDRSecurity?.openWhatsAppChat('Halo NDRComp, saya ingin konsultasi aplikasi web.') },
      ];

      services.forEach((s) => {
        base.push({
          icon: s.icon,
          title: `Layanan: ${s.title}`,
          meta: s.subtitle,
          key: `${s.title} ${s.subtitle}`.toLowerCase(),
          run: () => actions.openService?.(s.id),
        });
      });

      SAMPLE_INVOICES.forEach((inv) => {
        base.push({
          icon: '🧾',
          title: `${inv.code} — ${inv.client}`,
          meta: `${inv.service} • ${inv.amount} • ${inv.status}`,
          key: `${inv.code} ${inv.client} ${inv.service}`.toLowerCase(),
          run: () => {
            actions.toast?.(`${inv.code}: ${inv.client} (${inv.status} — ${inv.amount})`);
            actions.switchView?.('analitik');
          },
        });
      });

      return base;
    };

    const renderList = (query = '') => {
      const q = query.trim().toLowerCase();
      const all = buildCommands();
      currentItems = !q
        ? all.slice(0, 10)
        : all.filter((c) => c.title.toLowerCase().includes(q) || c.meta.toLowerCase().includes(q) || c.key.includes(q));
      activeIndex = 0;

      listEl.replaceChildren();
      if (currentItems.length === 0) {
        listEl.appendChild(el('div', { className: 'cmd-empty', text: 'Tidak ada hasil. Coba: "INV-2026", "Hotel", "Analitik", atau "Gelap".' }));
        return;
      }

      currentItems.forEach((item, idx) => {
        const row = el(
          'button',
          { className: `cmd-item${idx === activeIndex ? ' active' : ''}`, attrs: { type: 'button', role: 'option' } },
          [
            el('span', { className: 'cmd-item-ico', text: item.icon }),
            el('div', { className: 'cmd-item-body' }, [
              el('strong', { text: item.title }),
              el('small', { text: item.meta }),
            ]),
            el('span', { className: 'cmd-enter', text: '↵' }),
          ]
        );
        row.addEventListener('mouseenter', () => {
          activeIndex = idx;
          updateHighlight();
        });
        row.addEventListener('click', () => {
          close();
          item.run();
        });
        listEl.appendChild(row);
      });
    };

    const updateHighlight = () => {
      listEl.querySelectorAll('.cmd-item').forEach((n, i) => {
        n.classList.toggle('active', i === activeIndex);
      });
    };

    const open = () => {
      backdrop.classList.add('open');
      input.value = '';
      renderList('');
      setTimeout(() => input.focus(), 40);
    };
    const close = () => backdrop.classList.remove('open');

    input.addEventListener('input', () => renderList(input.value));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIndex = (activeIndex + 1) % Math.max(1, currentItems.length);
        updateHighlight();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIndex = (activeIndex - 1 + Math.max(1, currentItems.length)) % Math.max(1, currentItems.length);
        updateHighlight();
      } else if (e.key === 'Enter' && currentItems[activeIndex]) {
        e.preventDefault();
        const chosen = currentItems[activeIndex];
        close();
        chosen.run();
      }
    });

    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) close();
    });
    document.getElementById('cmdCloseBtn')?.addEventListener('click', close);
    triggerBtn?.addEventListener('click', open);

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (backdrop.classList.contains('open')) close();
        else open();
      } else if (e.key === 'Escape' && backdrop.classList.contains('open')) {
        close();
      }
    });

    window.NDRCommandPalette = Object.freeze({ open, close });
  }

  // Export FX helpers cleanly
  window.NDRFX = Object.freeze({
    fireMilestoneConfetti,
    playFlipModalOpen,
  });

  function boot() {
    initSpotlightAndGlare();
    initMilestoneTarget();
    initCommandPalette();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
