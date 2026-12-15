/**
 * Section 1: Victim One-Click SOS (No Login Required)
 * Auto-GPS capture, selectable need pills, automatic severity tagging,
 * direct Supabase sos_requests insert, and green-accented helpline cards.
 */
(function () {
  'use strict';

  const { t } = window.FloodI18n;
  const { showToast, escapeHtml } = window.FloodApp;
  const { DEFAULT_COORDS, HELPLINES } = window.FloodConfig.APP_CONSTANTS;

  let gpsAccuracyMeters = null;
  let gpsState = 'detecting';

  function getSelectedNeeds() {
    return Array.from(document.querySelectorAll('input[name="sos-need"]:checked')).map(
      (cb) => cb.value
    );
  }

  function updateNeedCardsAndSeverity() {
    const checkboxes = document.querySelectorAll('input[name="sos-need"]');
    checkboxes.forEach((cb) => {
      const card = cb.closest('.need-card');
      if (card) card.classList.toggle('active', cb.checked);
    });

    const selected = getSelectedNeeds();
    const severity = window.FloodStore.computeSeverity(selected);
    const badge = document.getElementById('auto-severity-badge');
    const wrapBadge = badge ? badge.closest('.badge') : null;
    const isCritical = severity === 'Critical';
    if (badge) {
      badge.textContent = isCritical ? t('severityCritical') : t('severityUrgent');
    }
    if (wrapBadge) {
      wrapBadge.className = `badge ${isCritical ? 'badge-critical' : 'badge-urgent'}`;
    }
  }

  function updateGpsBanner() {
    const statusEl = document.getElementById('gps-status-text');
    const coordsEl = document.getElementById('gps-coords-display');
    const latInput = document.getElementById('sos-lat');
    const lngInput = document.getElementById('sos-lng');

    if (!statusEl || !coordsEl || !latInput || !lngInput) return;

    const lat = parseFloat(latInput.value);
    const lng = parseFloat(lngInput.value);
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      coordsEl.textContent = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    }

    if (gpsState === 'detecting') {
      statusEl.textContent = t('gpsDetecting');
      statusEl.style.color = '#B45309';
    } else if (gpsState === 'locked') {
      const accTxt = gpsAccuracyMeters ? ` (±${Math.round(gpsAccuracyMeters)}m)` : '';
      statusEl.textContent = `${t('gpsLocked')}${accTxt}`;
      statusEl.style.color = '#1F7A4C';
    } else {
      statusEl.textContent = navigator.geolocation ? t('gpsDenied') : t('gpsUnsupported');
      statusEl.style.color = '#C2410C';
    }
  }

  function captureGPS() {
    const latInput = document.getElementById('sos-lat');
    const lngInput = document.getElementById('sos-lng');
    gpsState = 'detecting';
    updateGpsBanner();

    if (!navigator.geolocation) {
      gpsState = 'fallback';
      if (!latInput.value) latInput.value = DEFAULT_COORDS.lat.toFixed(5);
      if (!lngInput.value) lngInput.value = DEFAULT_COORDS.lng.toFixed(5);
      updateGpsBanner();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        latInput.value = pos.coords.latitude.toFixed(6);
        lngInput.value = pos.coords.longitude.toFixed(6);
        gpsAccuracyMeters = pos.coords.accuracy;
        gpsState = 'locked';
        updateGpsBanner();
      },
      () => {
        gpsState = 'fallback';
        if (!latInput.value) latInput.value = DEFAULT_COORDS.lat.toFixed(5);
        if (!lngInput.value) lngInput.value = DEFAULT_COORDS.lng.toFixed(5);
        updateGpsBanner();
      },
      {
        enableHighAccuracy: true,
        timeout: 9000,
        maximumAge: 15000
      }
    );
  }

  function renderHelplines(targetId) {
    const grid = document.getElementById(targetId);
    if (!grid) return;
    grid.innerHTML = HELPLINES.map(
      (h) => `
      <a class="helpline-card" href="tel:${escapeHtml(h.number)}">
        <span class="helpline-label" data-i18n="${escapeHtml(h.key)}">${escapeHtml(t(h.key))}</span>
        <span class="helpline-number">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#2D9B63" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.58 2.81.7A2 2 0 0 1 22 16.92z" />
          </svg>
          ${escapeHtml(h.number)}
        </span>
      </a>
    `
    ).join('');
  }

  function initPeopleStepper() {
    const input = document.getElementById('sos-people');
    const dec = document.getElementById('people-dec');
    const inc = document.getElementById('people-inc');
    if (!input || !dec || !inc) return;

    dec.addEventListener('click', () => {
      const val = Math.max(1, (parseInt(input.value, 10) || 1) - 1);
      input.value = String(val);
    });
    inc.addEventListener('click', () => {
      const val = Math.min(500, (parseInt(input.value, 10) || 1) + 1);
      input.value = String(val);
    });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const submitBtn = document.getElementById('btn-send-sos');
    const lat = parseFloat(document.getElementById('sos-lat').value);
    const lng = parseFloat(document.getElementById('sos-lng').value);
    const peopleCount = Math.max(1, parseInt(document.getElementById('sos-people').value, 10) || 1);
    const needs = getSelectedNeeds();
    const message = document.getElementById('sos-message').value;

    if (
      !Number.isFinite(lat) ||
      lat < -90 ||
      lat > 90 ||
      !Number.isFinite(lng) ||
      lng < -180 ||
      lng > 180
    ) {
      showToast('Enter a valid location: latitude must be between -90 and 90, longitude between -180 and 180.', 'error');
      return;
    }

    submitBtn.disabled = true;
    const originalText = submitBtn.textContent;
    submitBtn.textContent = t('sendingSos');

    try {
      const created = await window.FloodStore.createSOS({
        latitude: lat,
        longitude: lng,
        people_count: peopleCount,
        needs,
        message
      });

      const confirmBox = document.getElementById('sos-confirmation');
      const formEl = document.getElementById('sos-form');
      const idEl = document.getElementById('confirmed-sos-id');
      const metaEl = document.getElementById('confirmed-sos-meta');
      const deliveryNotice = document.getElementById('sos-local-only-notice');
      const sentTitle = document.getElementById('sos-sent-title');
      const sentBody = document.getElementById('sos-sent-body');
      const alertBox = confirmBox && confirmBox.querySelector('.alert-box');
      const sentToResponders = Boolean(window.FloodStore.getClient());

      if (deliveryNotice) deliveryNotice.classList.toggle('hidden', sentToResponders);
      if (sentTitle) sentTitle.classList.toggle('hidden', !sentToResponders);
      if (sentBody) sentBody.classList.toggle('hidden', !sentToResponders);
      if (alertBox) {
        alertBox.classList.toggle('alert-success', sentToResponders);
        alertBox.classList.toggle('alert-warning', !sentToResponders);
      }

      if (idEl) idEl.textContent = created.id;
      if (metaEl) {
        const sevLabel =
          created.severity === 'Critical' ? t('severityCritical') : t('severityUrgent');
        metaEl.innerHTML = `
          <span class="badge ${created.severity === 'Critical' ? 'badge-critical' : 'badge-urgent'}">
            ${escapeHtml(sevLabel)}
          </span>
          <span class="badge badge-mint">${escapeHtml(created.people_count)} ${escapeHtml(t('peopleUnit'))}</span>
          <span class="gps-coords-pill">${Number(created.latitude).toFixed(5)}, ${Number(created.longitude).toFixed(5)}</span>
        `;
      }

      if (formEl) formEl.classList.add('hidden');
      if (confirmBox) confirmBox.classList.remove('hidden');
      renderHelplines('confirm-helplines-grid');
      showToast(
        sentToResponders ? t('sosSentTitle') : t('sosSavedLocallyTitle'),
        sentToResponders ? 'success' : 'warning',
        5500
      );
      window.dispatchEvent(new CustomEvent('floodrelief-sos-created', { detail: created }));
    } catch (err) {
      showToast(err.message || 'Failed to send SOS. Please call 112 immediately.', 'error', 6000);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = originalText;
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    window.FloodApp.initShell();

    const latInput = document.getElementById('sos-lat');
    const lngInput = document.getElementById('sos-lng');
    if (latInput && !latInput.value) latInput.value = DEFAULT_COORDS.lat.toFixed(5);
    if (lngInput && !lngInput.value) lngInput.value = DEFAULT_COORDS.lng.toFixed(5);

    captureGPS();
    initPeopleStepper();
    updateNeedCardsAndSeverity();
    renderHelplines('quick-helplines-grid');

    document.getElementById('btn-refresh-gps').addEventListener('click', captureGPS);
    latInput.addEventListener('input', updateGpsBanner);
    lngInput.addEventListener('input', updateGpsBanner);

    document.querySelectorAll('input[name="sos-need"]').forEach((cb) => {
      cb.addEventListener('change', updateNeedCardsAndSeverity);
    });

    document.getElementById('sos-form').addEventListener('submit', handleSubmit);

    document.getElementById('btn-send-another').addEventListener('click', () => {
      document.getElementById('sos-confirmation').classList.add('hidden');
      document.getElementById('sos-form').classList.remove('hidden');
      updateNeedCardsAndSeverity();
    });

    window.addEventListener('floodrelief-lang-changed', () => {
      updateNeedCardsAndSeverity();
      updateGpsBanner();
      renderHelplines('quick-helplines-grid');
      renderHelplines('confirm-helplines-grid');
    });
  });
})();
