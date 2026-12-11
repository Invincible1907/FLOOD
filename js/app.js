/**
 * Shared Application Shell:
 * - Clean white sticky header with Rescue Emblem + "FloodRelief Live" on left
 * - 5-Language Instant Switcher ONLY on right
 * - Toast notifications & shared formatters
 */
(function (global) {
  'use strict';

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTimeAgo(isoDate) {
    if (!isoDate) return '';
    const diffMs = Date.now() - new Date(isoDate).getTime();
    const mins = Math.max(0, Math.floor(diffMs / 60000));
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  }

  function showToast(message, type = 'info', duration = 4200) {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      container.setAttribute('aria-live', 'polite');
      document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    container.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.25s ease';
      setTimeout(() => toast.remove(), 260);
    }, duration);
  }

  function renderHeader() {
    const mount = document.getElementById('app-header');
    if (!mount) return;

    mount.innerHTML = `
      <header class="site-header">
        <div class="topbar-inner">
          <div class="brand-lockup">
            <span class="brand-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 4v8" />
                <path d="M8 8h8" />
                <path d="M3 16c2.5-1.8 5.5-1.8 8 0s5.5 1.8 8 0 2.5-1.8 2-1.5" />
                <path d="M3 20c2.5-1.5 5.5-1.5 8 0s5.5 1.5 8 0" />
              </svg>
            </span>
            <div>
              <p class="brand-title" data-i18n="brandName">FloodRelief Live</p>
              <p class="brand-subtitle" data-i18n="brandTagline">Emergency Rescue &amp; Aid</p>
            </div>
          </div>

          <div class="lang-select-wrap">
            <label for="lang-switcher" data-i18n="langLabel">Language</label>
            <select id="lang-switcher" class="lang-select" aria-label="Language Selector">
              <option value="en">English</option>
              <option value="hi">हिन्दी (Hindi)</option>
              <option value="kn">ಕನ್ನಡ (Kannada)</option>
              <option value="ta">தமிழ் (Tamil)</option>
              <option value="ml">മലയാളം (Malayalam)</option>
            </select>
          </div>
        </div>
      </header>
    `;

    const langSwitcher = document.getElementById('lang-switcher');
    if (langSwitcher && global.FloodI18n) {
      langSwitcher.value = global.FloodI18n.getLang();
      langSwitcher.addEventListener('change', (e) => {
        global.FloodI18n.setLang(e.target.value);
      });
    }
  }

  function renderFooter() {
    const mount = document.getElementById('app-footer');
    if (!mount) return;
    mount.innerHTML = `
      <footer class="site-footer">
        <p style="margin:0;" data-i18n="footerText">
          FloodRelief Live — Emergency Rescue &amp; Aid Coordination Platform
        </p>
      </footer>
    `;
  }

  function initShell() {
    renderHeader();
    renderFooter();
    if (global.FloodI18n) {
      document.documentElement.lang = global.FloodI18n.getLang();
      global.FloodI18n.applyTranslations();
    }
  }

  global.FloodApp = {
    initShell,
    escapeHtml,
    formatTimeAgo,
    showToast
  };
})(window);
