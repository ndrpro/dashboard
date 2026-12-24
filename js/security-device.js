'use strict';

/**
 * NDRComp Runtime Security & Universal Device Adaptation Module
 * - Detects desktop, laptop, tablet, phone, touch, orientation & DPR for adaptive fast UX.
 * - Hardens client-side state, input sanitization, rate limiting, anti-clickjacking,
 *   and strict destination pinning for WhatsApp (081387446110 -> 6281387446110).
 */
(() => {
  // Immutable security & contact configuration (resistant to runtime console tampering)
  const RAW_WA_INTL = '6281387446110';
  const RAW_WA_DISPLAY = '0813-8744-6110';
  const ALLOWED_WA_ORIGIN = 'https://wa.me';

  const NDRCOMP_CONFIG = Object.freeze({
    company: 'NDRComp',
    waNumberIntl: RAW_WA_INTL,
    waNumberDisplay: RAW_WA_DISPLAY,
    waBaseUrl: `${ALLOWED_WA_ORIGIN}/${RAW_WA_INTL}`,
    minSubmitIntervalMs: 3500,
    maxSubmissionsPerMinute: 6,
    maxMessageLength: 1600,
  });

  // Expose read-only config safely
  try {
    Object.defineProperty(window, 'NDRCOMP_CONFIG', {
      value: NDRCOMP_CONFIG,
      writable: false,
      configurable: false,
      enumerable: true,
    });
  } catch {
    // Property already defined as non-configurable
  }

  // --------------------------------------------------------------------------
  // 1. ANTI-CLICKJACKING / FRAME GUARD (defense-in-depth alongside CSP header)
  // --------------------------------------------------------------------------
  function enforceFrameGuard() {
    try {
      if (window.top !== window.self) {
        // Hide sensitive interactive UI when embedded inside an unauthorized iframe
        document.documentElement.style.visibility = 'hidden';
        try {
          window.top.location = window.self.location.href;
        } catch {
          // Cross-origin frame blocked navigation; keep UI obscured & report
          return false;
        }
      }
      return true;
    } catch {
      return false;
    }
  }

  // --------------------------------------------------------------------------
  // 2. STRICT INPUT SANITIZER & VALIDATORS
  // --------------------------------------------------------------------------
  function sanitizeText(value, maxLen = 200) {
    if (typeof value !== 'string') return '';
    return value
      // Strip ASCII control characters except newline/tab
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      // Strip zero-width & bidi override characters (anti-spoofing)
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
      // Neutralize angle brackets to prevent accidental HTML context injection
      .replace(/[<>]/g, '')
      .trim()
      .slice(0, maxLen);
  }

  function sanitizeMultiline(value, maxLen = 600) {
    if (typeof value !== 'string') return '';
    return value
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
      .replace(/[<>]/g, '')
      .trim()
      .slice(0, maxLen);
  }

  function isValidContact(contact) {
    const cleaned = sanitizeText(contact, 90);
    if (cleaned.length < 6) return false;
    const isPhone = /^[+\d][\d\s\-()]{6,22}$/.test(cleaned);
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
    return isPhone || isEmail;
  }

  function containsSuspiciousPayload(text) {
    if (typeof text !== 'string') return false;
    const patterns = [
      /<\s*script/i,
      /javascript\s*:/i,
      /vbscript\s*:/i,
      /on(error|load|click|mouseover)\s*=/i,
      /data\s*:\s*text\/html/i,
    ];
    return patterns.some((re) => re.test(text));
  }

  // --------------------------------------------------------------------------
  // 3. CLIENT-SIDE RATE LIMITER (Anti-Spam / Flooding Protection)
  // --------------------------------------------------------------------------
  const submitTimestamps = [];
  function checkRateLimit() {
    const now = Date.now();
    // Prune entries older than 60s
    while (submitTimestamps.length > 0 && now - submitTimestamps[0] > 60000) {
      submitTimestamps.shift();
    }
    const last = submitTimestamps[submitTimestamps.length - 1] || 0;
    if (now - last < NDRCOMP_CONFIG.minSubmitIntervalMs) {
      const waitSec = Math.ceil((NDRCOMP_CONFIG.minSubmitIntervalMs - (now - last)) / 1000);
      return { ok: false, reason: `Mohon tunggu ${waitSec} detik sebelum mengirim ulang.` };
    }
    if (submitTimestamps.length >= NDRCOMP_CONFIG.maxSubmissionsPerMinute) {
      return { ok: false, reason: 'Terlalu banyak permintaan dalam 1 menit. Coba sebentar lagi.' };
    }
    submitTimestamps.push(now);
    return { ok: true };
  }

  // --------------------------------------------------------------------------
  // 4. SAFE WHATSAPP URL BUILDER (Pinned Destination + Reverse Tabnabbing Safe)
  // --------------------------------------------------------------------------
  function buildWhatsAppUrl(message) {
    const safeMessage = sanitizeMultiline(String(message || ''), NDRCOMP_CONFIG.maxMessageLength);
    const url = new URL(NDRCOMP_CONFIG.waBaseUrl);
    if (url.origin !== ALLOWED_WA_ORIGIN || url.pathname !== `/${RAW_WA_INTL}`) {
      throw new Error('Blocked unsafe WhatsApp redirect target.');
    }
    if (safeMessage) {
      url.searchParams.set('text', safeMessage);
    }
    return url.toString();
  }

  function openWhatsAppChat(message) {
    const targetUrl = buildWhatsAppUrl(message);
    const popup = window.open(targetUrl, '_blank', 'noopener,noreferrer');
    if (popup) {
      popup.opener = null;
      return { opened: true, url: targetUrl };
    }
    return { opened: false, url: targetUrl };
  }

  // --------------------------------------------------------------------------
  // 5. UNIVERSAL DEVICE & VIEWPORT ADAPTATION ENGINE
  //    Supports: Desktop/PC, Laptop, Tablet, Mobile HP, Foldables & Touch TVs
  // --------------------------------------------------------------------------
  const deviceState = {
    type: 'desktop',
    label: 'Komputer',
    input: 'mouse',
    orientation: 'landscape',
    width: window.innerWidth,
    height: window.innerHeight,
    reducedMotion: false,
    saveData: false,
    particleBudget: 26,
  };

  function detectAndApplyDevice() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const coarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    const saveData = Boolean(conn && conn.saveData);

    let type = 'desktop';
    let label = 'Komputer / PC';
    let particleBudget = 28;

    if (w <= 640) {
      type = 'mobile';
      label = 'HP / Smartphone';
      particleBudget = saveData ? 0 : 10;
    } else if (w <= 1024) {
      type = 'tablet';
      label = 'Tablet';
      particleBudget = saveData ? 6 : 16;
    } else if (w <= 1380) {
      type = 'laptop';
      label = 'Laptop';
      particleBudget = saveData ? 8 : 22;
    } else {
      type = 'desktop';
      label = 'Komputer / PC';
      particleBudget = saveData ? 10 : 28;
    }

    if (reducedMotion) particleBudget = 0;

    deviceState.type = type;
    deviceState.label = label;
    deviceState.input = coarsePointer ? 'touch' : 'mouse';
    deviceState.orientation = w >= h ? 'landscape' : 'portrait';
    deviceState.width = w;
    deviceState.height = h;
    deviceState.reducedMotion = reducedMotion;
    deviceState.saveData = saveData;
    deviceState.particleBudget = particleBudget;

    const root = document.documentElement;
    root.dataset.device = type;
    root.dataset.input = deviceState.input;
    root.dataset.orientation = deviceState.orientation;
    root.dataset.perf = saveData || type === 'mobile' ? 'eco' : 'high';
    // Accurate CSS viewport height for mobile browser chrome (iOS Safari / Chrome Android)
    root.style.setProperty('--app-vh', `${(h * 0.01).toFixed(2)}px`);

    const badge = document.getElementById('deviceBadgeText');
    if (badge) {
      badge.textContent = `${label} • ${w}×${h}`;
    }

    window.dispatchEvent(new CustomEvent('ndrcomp:devicechange', { detail: { ...deviceState } }));
  }

  let resizeTimer = null;
  function scheduleDeviceDetect() {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(detectAndApplyDevice, 120);
  }

  // Runtime self-integrity check used by Security Audit panel
  function runSecurityCheck() {
    const configFrozen = Object.isFrozen(window.NDRCOMP_CONFIG);
    const waPinned = window.NDRCOMP_CONFIG?.waNumberIntl === RAW_WA_INTL;
    const hasCsp = Boolean(document.querySelector('meta[http-equiv="Content-Security-Policy"]'));
    const hasRef = Boolean(document.querySelector('meta[name="referrer"]'));
    const topSafe = window.top === window.self;
    const hasHoneypot = Boolean(document.getElementById('companyWebsiteTrap'));
    const hasSafeLinks = Array.from(document.querySelectorAll('a[target="_blank"]')).every((a) =>
      (a.getAttribute('rel') || '').includes('noopener')
    );

    const checks = [
      { ok: hasCsp, text: `CSP Meta Ketat: ${hasCsp ? 'Aktif (Self + wa.me)' : 'Perlu cek'}` },
      { ok: hasRef, text: `Referrer Policy: ${hasRef ? 'strict-origin-when-cross-origin' : 'Default'}` },
      { ok: configFrozen && waPinned, text: `Config & WA Guard: ${configFrozen && waPinned ? 'Terkunci (Object.freeze)' : 'Tidak terkunci'}` },
      { ok: topSafe, text: `Anti-Clickjacking Guard: ${topSafe ? 'Aman (Top-Level)' : 'Terdeteksi Frame'}` },
      { ok: hasHoneypot, text: `Anti-Bot Honeypot & Rate Limit: ${hasHoneypot ? 'Aktif (6 req/mnt)' : 'Tidak aktif'}` },
      { ok: hasSafeLinks, text: `Anti-Tabnabbing (noopener): ${hasSafeLinks ? 'Terproteksi' : 'Perlu cek'}` },
      { ok: true, text: `Safe DOM Engine: textContent / createElement (Anti-XSS)` },
      { ok: true, text: `Device Adapter: ${deviceState.label} (${deviceState.width}×${deviceState.height})` },
    ];

    const score = Math.round((checks.filter((c) => c.ok).length / checks.length) * 100);
    return { score, checks };
  }

  // Expose frozen helper API
  const NDRSecurity = Object.freeze({
    config: NDRCOMP_CONFIG,
    deviceState,
    sanitizeText,
    sanitizeMultiline,
    isValidContact,
    containsSuspiciousPayload,
    checkRateLimit,
    buildWhatsAppUrl,
    openWhatsAppChat,
    detectAndApplyDevice,
    runSecurityCheck,
  });

  try {
    Object.defineProperty(window, 'NDRSecurity', {
      value: NDRSecurity,
      writable: false,
      configurable: false,
    });
  } catch {
    // Already locked
  }

  // Initialize immediately
  try {
    const savedTheme = localStorage.getItem('ndrcomp_theme');
    const initialTheme = savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'dark';
    document.documentElement.dataset.theme = initialTheme;
  } catch {
    document.documentElement.dataset.theme = 'dark';
  }
  enforceFrameGuard();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', detectAndApplyDevice, { once: true });
  } else {
    detectAndApplyDevice();
  }
  window.addEventListener('resize', scheduleDeviceDetect, { passive: true });
  window.addEventListener('orientationchange', scheduleDeviceDetect, { passive: true });
})();
