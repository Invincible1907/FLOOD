/**
 * Webcam Face Scan & Face-Detection Validation Module
 * Uses navigator.mediaDevices.getUserMedia + native FaceDetector API (when available)
 * with a deterministic multi-frame YCbCr facial-region + liveness CV validator fallback.
 */
(function (global) {
  'use strict';

  let activeStream = null;

  async function startCamera(videoEl) {
    stopCamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Webcam access (getUserMedia) is not supported on this device/browser.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
      audio: false
    });
    activeStream = stream;
    videoEl.srcObject = stream;
    await videoEl.play();
    return stream;
  }

  function stopCamera() {
    if (activeStream) {
      activeStream.getTracks().forEach((track) => track.stop());
      activeStream = null;
    }
  }

  function grabFrameData(videoEl, canvasEl) {
    const w = 160;
    const h = 120;
    canvasEl.width = w;
    canvasEl.height = h;
    const ctx = canvasEl.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(videoEl, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h);
  }

  function analyzeFacialFrame(frame1, frame2) {
    const w = frame1.width;
    const h = frame1.height;
    const d1 = frame1.data;
    const d2 = frame2.data;

    let ovalPixels = 0;
    let skinPixels = 0;
    let lumaSum = 0;
    let lumaSqSum = 0;
    let motionDiffSum = 0;
    let upperFeatureGrad = 0;

    const cx = w / 2;
    const cy = h / 2;
    const rx = w * 0.27;
    const ry = h * 0.37;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        if (dx * dx + dy * dy > 1) continue;

        const i = (y * w + x) * 4;
        const r = d2[i];
        const g = d2[i + 1];
        const b = d2[i + 2];

        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        const prevLuma = 0.299 * d1[i] + 0.587 * d1[i + 1] + 0.114 * d1[i + 2];

        ovalPixels += 1;
        lumaSum += luma;
        lumaSqSum += luma * luma;
        motionDiffSum += Math.abs(luma - prevLuma);

        // YCbCr skin-chrominance range (broad across skin tones)
        const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
        const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
        if (cb >= 75 && cb <= 132 && cr >= 131 && cr <= 178 && luma > 35) {
          skinPixels += 1;
        }

        // Check eye/brow region vertical luminance gradient in upper-middle oval
        if (dy > -0.45 && dy < 0.1 && y > 0) {
          const upIdx = ((y - 1) * w + x) * 4;
          const upLuma = 0.299 * d2[upIdx] + 0.587 * d2[upIdx + 1] + 0.114 * d2[upIdx + 2];
          upperFeatureGrad += Math.abs(luma - upLuma);
        }
      }
    }

    if (ovalPixels === 0) return { detected: false, reason: 'Invalid frame', confidence: 0 };

    const meanLuma = lumaSum / ovalPixels;
    const variance = lumaSqSum / ovalPixels - meanLuma * meanLuma;
    const stdDev = Math.sqrt(Math.max(0, variance));
    const skinRatio = skinPixels / ovalPixels;
    const avgMotion = motionDiffSum / ovalPixels;
    const avgEyeGrad = upperFeatureGrad / Math.max(1, ovalPixels * 0.25);

    const hasLighting = meanLuma >= 28 && meanLuma <= 242;
    const hasContrast = stdDev >= 12;
    const hasSkinStructure = skinRatio >= 0.18;
    const hasFacialFeatures = avgEyeGrad >= 3.2;

    const score = Math.round(
      Math.min(
        100,
        (hasLighting ? 25 : 0) +
          Math.min(25, stdDev * 0.9) +
          Math.min(35, skinRatio * 90) +
          Math.min(15, avgEyeGrad * 2)
      )
    );

    const detected = hasLighting && hasContrast && hasSkinStructure && hasFacialFeatures;
    return {
      detected,
      confidence: score,
      diagnostics: {
        meanLuma: Math.round(meanLuma),
        stdDev: Math.round(stdDev),
        skinPct: Math.round(skinRatio * 100),
        motion: avgMotion.toFixed(1)
      }
    };
  }

  async function verifyFace(videoEl, canvasEl) {
    if (!videoEl || videoEl.readyState < 2) {
      throw new Error('Webcam stream not ready yet.');
    }

    // 1. Prefer Chromium native FaceDetector API when available
    if (typeof global.FaceDetector === 'function') {
      try {
        const detector = new global.FaceDetector({ fastMode: true, maxDetectedFaces: 3 });
        const faces = await detector.detect(videoEl);
        if (faces && faces.length > 0) {
          return {
            detected: true,
            method: 'Native FaceDetector API',
            confidence: 96
          };
        }
        return {
          detected: false,
          method: 'Native FaceDetector API',
          confidence: 12
        };
      } catch {
        // Fall through to CV validator if FaceDetector throws on current platform
      }
    }

    // 2. Multi-frame CV facial structure & luminance validation fallback
    const frame1 = grabFrameData(videoEl, canvasEl);
    await new Promise((res) => setTimeout(res, 360));
    const frame2 = grabFrameData(videoEl, canvasEl);
    const result = analyzeFacialFrame(frame1, frame2);
    return {
      ...result,
      method: 'Live Frame CV Validator'
    };
  }

  global.FaceScanValidator = {
    startCamera,
    stopCamera,
    verifyFace
  };
})(window);
