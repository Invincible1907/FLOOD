/**
 * Section 3B: NGO & Volunteer Registration & Login
 * 1. First-Time Registration: Mobile + OTP -> Name/Organization + Role -> Password
 * 2. Returning Login: Mobile + Password
 * 3. Forgot Password: Mobile OTP + forgot_password_count tracking;
 *    > 3 attempts enforces Webcam Face Scan verification before password reset or login.
 */
(function () {
  'use strict';

  const { t } = window.FloodI18n;
  const { showToast, escapeHtml } = window.FloodApp;

  let regOtpCode = '';
  let regOtpVerified = false;
  let regMobileLocked = '';

  let resetOtpCode = '';
  let resetMobileTarget = '';
  let pendingLoginPassword = '';
  let faceUnlockReason = null;

  function generateOtp() {
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  function switchTab(tab) {
    window.FaceScanValidator.stopCamera();
    document.querySelectorAll('.auth-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    document.getElementById('panel-login').classList.toggle('hidden', tab !== 'login');
    document.getElementById('panel-register').classList.toggle('hidden', tab !== 'register');
    document.getElementById('panel-forgot').classList.toggle('hidden', tab !== 'forgot');
  }

  function renderSessionView() {
    const session = window.FloodStore.getSession();
    const authCard = document.getElementById('auth-panels-wrapper');
    const sessionCard = document.getElementById('session-active-card');
    const detailsEl = document.getElementById('session-details');

    if (session) {
      authCard.classList.add('hidden');
      sessionCard.classList.remove('hidden');
      detailsEl.innerHTML = `
        <div style="display:grid; gap:0.4rem; font-size:0.94rem;">
          <div><strong>Name / Organization:</strong> ${escapeHtml(session.org_name)}</div>
          <div><strong>Role:</strong> <span class="badge badge-mint">${escapeHtml(session.role)}</span></div>
          <div><strong>Mobile:</strong> ${escapeHtml(session.mobile_no)}</div>
          <div>
            <strong>Face Verification Status:</strong>
            <span class="badge ${session.face_verified ? 'badge-resolved' : 'badge-mint'}">
              ${session.face_verified ? 'Face Verified' : 'Standard Password Session'}
            </span>
          </div>
        </div>
      `;
    } else {
      authCard.classList.remove('hidden');
      sessionCard.classList.add('hidden');
    }
  }

  function openFaceScanGate(mobileNo, reason) {
    faceUnlockReason = reason;
    resetMobileTarget = mobileNo;
    const gate = document.getElementById('face-scan-gate');
    const statusEl = document.getElementById('face-scan-status');
    const ringEl = document.getElementById('face-oval-ring');
    const verifyBtn = document.getElementById('btn-verify-face');

    gate.classList.remove('hidden');
    ringEl.classList.remove('verified');
    verifyBtn.disabled = true;
    statusEl.textContent = 'Click "Start Webcam Face Scan" and center your face inside the oval.';
    statusEl.style.color = '#B45309';

    gate.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function closeFaceScanGate() {
    window.FaceScanValidator.stopCamera();
    document.getElementById('face-scan-gate').classList.add('hidden');
  }

  function initRegisterFlow() {
    const sendOtpBtn = document.getElementById('btn-reg-send-otp');
    const verifyOtpBtn = document.getElementById('btn-reg-verify-otp');
    const otpGroup = document.getElementById('reg-otp-group');
    const detailsGroup = document.getElementById('reg-details-group');
    const otpBanner = document.getElementById('reg-otp-banner');
    const regForm = document.getElementById('register-form');

    sendOtpBtn.addEventListener('click', async () => {
      const mobile = window.FloodStore.normalizeMobile(document.getElementById('reg-mobile').value);
      if (mobile.length !== 10) {
        showToast('Enter a valid 10-digit mobile number.', 'warning');
        return;
      }

      try {
        const existing = await window.FloodStore.getUserByMobile(mobile);
        if (existing) {
          showToast('Mobile number is already registered. Use Returning Login.', 'warning');
          return;
        }
      } catch (err) {
        showToast(err.message || 'Unable to verify mobile number.', 'error');
        return;
      }

      regOtpCode = generateOtp();
      regOtpVerified = false;
      regMobileLocked = mobile;
      otpGroup.classList.remove('hidden');
      otpBanner.classList.remove('hidden');
      otpBanner.textContent = `${t('otpSentMsg')} ${regOtpCode}`;
      showToast(`${t('otpSentMsg')} ${regOtpCode}`, 'info', 6000);
    });

    verifyOtpBtn.addEventListener('click', () => {
      const entered = document.getElementById('reg-otp-input').value.trim();
      if (!regOtpCode || entered !== regOtpCode) {
        showToast(t('otpInvalidMsg'), 'error');
        return;
      }
      regOtpVerified = true;
      otpBanner.classList.add('hidden');
      detailsGroup.classList.remove('hidden');
      verifyOtpBtn.disabled = true;
      sendOtpBtn.disabled = true;
      document.getElementById('reg-mobile').readOnly = true;
      document.getElementById('reg-otp-input').readOnly = true;
      showToast('Mobile OTP verified! Now create your password and profile.', 'success');
    });

    regForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!regOtpVerified) {
        showToast('Please verify your Mobile OTP first.', 'warning');
        return;
      }
      const password = document.getElementById('reg-password').value;
      const confirm = document.getElementById('reg-confirm-password').value;
      const orgName = document.getElementById('reg-org-name').value.trim();
      const role = document.getElementById('reg-role').value;

      if (password.length < 6) {
        showToast('Password must be at least 6 characters.', 'warning');
        return;
      }
      if (password !== confirm) {
        showToast('Passwords do not match.', 'error');
        return;
      }
      if (!orgName) {
        showToast('Please enter your Name or Organization.', 'warning');
        return;
      }

      try {
        await window.FloodStore.registerUser({
          mobile_no: regMobileLocked,
          password,
          org_name: orgName,
          role
        });
        showToast(t('regSuccessMsg'), 'success');
        regForm.reset();
        regOtpVerified = false;
        regOtpCode = '';
        regMobileLocked = '';
        otpGroup.classList.add('hidden');
        detailsGroup.classList.add('hidden');
        otpBanner.classList.add('hidden');
        verifyOtpBtn.disabled = false;
        sendOtpBtn.disabled = false;
        document.getElementById('reg-mobile').readOnly = false;
        document.getElementById('reg-otp-input').readOnly = false;
        renderSessionView();
      } catch (err) {
        showToast(err.message || 'Registration failed', 'error');
      }
    });
  }

  function initLoginFlow() {
    const loginForm = document.getElementById('login-form');
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const mobile = window.FloodStore.normalizeMobile(document.getElementById('login-mobile').value);
      const password = document.getElementById('login-password').value;

      if (mobile.length !== 10 || !password) {
        showToast('Enter mobile number and password.', 'warning');
        return;
      }

      try {
        const res = await window.FloodStore.verifyCredentials(mobile, password);
        if (res.ok) {
          closeFaceScanGate();
          showToast('Signed in successfully!', 'success');
          loginForm.reset();
          renderSessionView();
          return;
        }

        if (res.reason === 'face_required') {
          pendingLoginPassword = password;
          showToast(t('faceLockoutTitle'), 'warning', 5500);
          openFaceScanGate(mobile, 'login');
          return;
        }

        showToast(t('invalidCreds'), 'error');
      } catch (err) {
        showToast(err.message || 'Login failed', 'error');
      }
    });
  }

  function initForgotFlow() {
    const startResetBtn = document.getElementById('btn-start-reset');
    const resetForm = document.getElementById('forgot-form');
    const otpStepEl = document.getElementById('forgot-otp-step');
    const counterEl = document.getElementById('forgot-attempt-counter');
    const otpBanner = document.getElementById('forgot-otp-banner');

    function proceedToResetOtp(user) {
      resetOtpCode = generateOtp();
      resetMobileTarget = user.mobile_no;
      otpStepEl.classList.remove('hidden');
      otpBanner.classList.remove('hidden');
      otpBanner.textContent = `${t('otpSentMsg')} ${resetOtpCode}`;
      showToast(`${t('otpSentMsg')} ${resetOtpCode}`, 'info', 6000);
    }

    startResetBtn.addEventListener('click', async () => {
      const mobile = window.FloodStore.normalizeMobile(document.getElementById('forgot-mobile').value);
      if (mobile.length !== 10) {
        showToast('Enter your registered 10-digit mobile number.', 'warning');
        return;
      }

      try {
        const updatedUser = await window.FloodStore.incrementForgotCount(mobile);
        const count = Number(updatedUser.forgot_password_count || 0);
        counterEl.classList.remove('hidden');
        counterEl.innerHTML = `<strong data-i18n="forgotCountWarning">${escapeHtml(t('forgotCountWarning'))}</strong> ${count} / 3`;

        if (count > 3) {
          otpStepEl.classList.add('hidden');
          openFaceScanGate(mobile, 'reset');
          showToast(t('faceLockoutTitle'), 'warning', 5500);
        } else {
          closeFaceScanGate();
          proceedToResetOtp(updatedUser);
        }
      } catch (err) {
        showToast(err.message || 'Mobile number not found', 'error');
      }
    });

    resetForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const enteredOtp = document.getElementById('forgot-otp-input').value.trim();
      const newPwd = document.getElementById('forgot-new-password').value;

      if (!resetOtpCode || enteredOtp !== resetOtpCode) {
        showToast(t('otpInvalidMsg'), 'error');
        return;
      }
      if (newPwd.length < 6) {
        showToast('New password must be at least 6 characters.', 'warning');
        return;
      }

      try {
        await window.FloodStore.updateUserPassword(resetMobileTarget, newPwd);
        showToast(t('pwdResetSuccess'), 'success');
        resetForm.reset();
        otpStepEl.classList.add('hidden');
        otpBanner.classList.add('hidden');
        switchTab('login');
      } catch (err) {
        showToast(err.message || 'Password reset failed', 'error');
      }
    });

    const startCamBtn = document.getElementById('btn-start-camera');
    const verifyFaceBtn = document.getElementById('btn-verify-face');
    const videoEl = document.getElementById('face-video');
    const canvasEl = document.getElementById('face-canvas');
    const statusEl = document.getElementById('face-scan-status');
    const ringEl = document.getElementById('face-oval-ring');

    startCamBtn.addEventListener('click', async () => {
      try {
        statusEl.textContent = 'Starting webcam...';
        statusEl.style.color = '#1F7A4C';
        await window.FaceScanValidator.startCamera(videoEl);
        verifyFaceBtn.disabled = false;
        statusEl.textContent = 'Camera active. Align face inside the oval and click "Capture & Verify Face".';
        statusEl.style.color = '#1F7A4C';
      } catch (err) {
        statusEl.textContent = err.message || 'Could not access webcam.';
        statusEl.style.color = '#DC2626';
        showToast(err.message || 'Webcam permission required for Face Scan.', 'error');
      }
    });

    verifyFaceBtn.addEventListener('click', async () => {
      verifyFaceBtn.disabled = true;
      statusEl.textContent = 'Scanning facial landmarks & liveness...';
      try {
        const result = await window.FaceScanValidator.verifyFace(videoEl, canvasEl);
        if (!result.detected) {
          ringEl.classList.remove('verified');
          statusEl.textContent = `${t('faceFailedMsg')} (${result.method}, score: ${result.confidence}%)`;
          statusEl.style.color = '#DC2626';
          verifyFaceBtn.disabled = false;
          return;
        }

        ringEl.classList.add('verified');
        statusEl.textContent = `${t('faceVerifiedSuccess')} (${result.method}, ${result.confidence}%)`;
        statusEl.style.color = '#16A34A';

        const verifiedUser = await window.FloodStore.markFaceVerified(resetMobileTarget);
        showToast(t('faceVerifiedSuccess'), 'success');

        setTimeout(async () => {
          closeFaceScanGate();
          if (faceUnlockReason === 'reset') {
            proceedToResetOtp(verifiedUser);
          } else if (faceUnlockReason === 'login' && pendingLoginPassword) {
            const loginRes = await window.FloodStore.verifyCredentials(
              resetMobileTarget,
              pendingLoginPassword
            );
            pendingLoginPassword = '';
            if (loginRes.ok) {
              document.getElementById('login-form').reset();
              renderSessionView();
              showToast('Face verified & logged in!', 'success');
            }
          }
        }, 700);
      } catch (err) {
        verifyFaceBtn.disabled = false;
        statusEl.textContent = err.message || 'Face scan error.';
        statusEl.style.color = '#DC2626';
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.auth-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('btn-sign-out').addEventListener('click', () => {
      window.FloodStore.setSession(null);
      renderSessionView();
      showToast('Signed out.', 'info');
    });

    initRegisterFlow();
    initLoginFlow();
    initForgotFlow();
    renderSessionView();
  });
})();
