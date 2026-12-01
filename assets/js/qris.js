(function () {
    const videoEl = document.getElementById("qrisVideo");
    const canvasEl = document.getElementById("qrisCanvas");
    const statusEl = document.getElementById("qrisCameraStatus");
    const btnRetry = document.getElementById("btnRetryCamera");
    const btnBack = document.getElementById("btnBackQris");
    const btnFlash = document.getElementById("btnToggleFlash");
    const btnGallery = document.getElementById("btnOpenGallery");
    const galleryInput = document.getElementById("qrisGalleryInput");

    let mediaStream = null;
    let videoTrack = null;
    let torchEnabled = false;
    let isScanning = false;
    let isDetecting = false;
    let isHandled = false;
    let rafId = null;
    let lastScanTs = 0;
    let lastErrorToastTs = 0;
    let nativeDetector = null;

    if (typeof window.BarcodeDetector !== "undefined") {
        try {
            nativeDetector = new window.BarcodeDetector({ formats: ["qr_code"] });
        } catch (e) {
            nativeDetector = null;
        }
    }

    function showStatus(msg, showRetry) {
        if (statusEl) {
            if (msg) {
                statusEl.textContent = msg;
                statusEl.classList.remove("is-hidden");
            } else {
                statusEl.textContent = "";
                statusEl.classList.add("is-hidden");
            }
        }
        if (btnRetry) {
            if (showRetry) {
                btnRetry.classList.remove("is-hidden");
            } else {
                btnRetry.classList.add("is-hidden");
            }
        }
    }

    function stopCamera() {
        isScanning = false;
        isDetecting = false;
        if (rafId) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        if (mediaStream) {
            mediaStream.getTracks().forEach(function (track) {
                try { track.stop(); } catch (e) { }
            });
            mediaStream = null;
            videoTrack = null;
        }
        if (videoEl) {
            videoEl.srcObject = null;
        }
        torchEnabled = false;
        if (btnFlash) btnFlash.classList.remove("active");
    }

    function handleDecodedText(rawText) {
        if (isHandled || !rawText) return;
        const parsed = SeaBankQRIS.parse(rawText);
        if (!parsed.valid) {
            const now = Date.now();
            if (now - lastErrorToastTs > 2200) {
                lastErrorToastTs = now;
                SeaBankUtils.showToast("Kode QR bukan format QRIS yang valid");
            }
            return;
        }

        isHandled = true;
        stopCamera();
        try {
            if (navigator.vibrate) navigator.vibrate(50);
        } catch (e) { }
        window.location.href = SeaBankQRIS.buildTransferUrl(parsed);
    }

    function decodeWithJsQR(imageData) {
        if (typeof window.jsQR !== "function" || !imageData) return null;
        const found = window.jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "attemptBoth"
        });
        return found && found.data ? found.data : null;
    }

    function boostContrast(imageData) {
        const out = new Uint8ClampedArray(imageData.data.length);
        const src = imageData.data;
        let minLum = 255;
        let maxLum = 0;
        for (let i = 0; i < src.length; i += 4) {
            const lum = 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
            if (lum < minLum) minLum = lum;
            if (lum > maxLum) maxLum = lum;
        }
        const range = Math.max(1, maxLum - minLum);
        for (let i = 0; i < src.length; i += 4) {
            const lum = 0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2];
            let norm = ((lum - minLum) / range) * 255;
            norm = norm < 0 ? 0 : (norm > 255 ? 255 : norm);
            out[i] = norm;
            out[i + 1] = norm;
            out[i + 2] = norm;
            out[i + 3] = 255;
        }
        return new ImageData(out, imageData.width, imageData.height);
    }

    function extractBlueChannel(imageData) {
        const out = new Uint8ClampedArray(imageData.data.length);
        const src = imageData.data;
        let minB = 255;
        let maxB = 0;
        for (let i = 0; i < src.length; i += 4) {
            const b = src[i + 2];
            if (b < minB) minB = b;
            if (b > maxB) maxB = b;
        }
        const range = Math.max(1, maxB - minB);
        for (let i = 0; i < src.length; i += 4) {
            const norm = ((src[i + 2] - minB) / range) * 255;
            out[i] = norm;
            out[i + 1] = norm;
            out[i + 2] = norm;
            out[i + 3] = 255;
        }
        return new ImageData(out, imageData.width, imageData.height);
    }

    function scanFrameViaCanvas() {
        if (isHandled || !canvasEl || !videoEl) return;
        const vw = videoEl.videoWidth;
        const vh = videoEl.videoHeight;
        if (!vw || !vh) return;

        const ctx = canvasEl.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;

        const cropSize = Math.floor(Math.min(vw, vh) * 0.8);
        const sx = Math.floor((vw - cropSize) / 2);
        const sy = Math.floor((vh - cropSize) / 2);
        const targetSize = Math.min(cropSize, 600);

        canvasEl.width = targetSize;
        canvasEl.height = targetSize;
        ctx.drawImage(videoEl, sx, sy, cropSize, cropSize, 0, 0, targetSize, targetSize);

        const cropData = ctx.getImageData(0, 0, targetSize, targetSize);
        const cropResult = decodeWithJsQR(cropData) || decodeWithJsQR(extractBlueChannel(cropData));
        if (cropResult) {
            handleDecodedText(cropResult);
            return;
        }

        const scale = Math.min(1, 640 / Math.max(vw, vh));
        const fw = Math.max(1, Math.round(vw * scale));
        const fh = Math.max(1, Math.round(vh * scale));
        canvasEl.width = fw;
        canvasEl.height = fh;
        ctx.drawImage(videoEl, 0, 0, fw, fh);

        const fullData = ctx.getImageData(0, 0, fw, fh);
        const fullResult = decodeWithJsQR(fullData);
        if (fullResult) {
            handleDecodedText(fullResult);
        }
    }

    function scanVideoFrame(timestamp) {
        if (!isScanning || isHandled) return;
        rafId = requestAnimationFrame(scanVideoFrame);

        if (isDetecting || timestamp - lastScanTs < 180) return;
        lastScanTs = timestamp;

        if (!videoEl || videoEl.readyState < 2 || !videoEl.videoWidth || !videoEl.videoHeight) {
            return;
        }

        if (nativeDetector) {
            isDetecting = true;
            nativeDetector.detect(videoEl).then(function (barcodes) {
                isDetecting = false;
                if (isHandled) return;
                if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
                    handleDecodedText(barcodes[0].rawValue);
                    return;
                }
                scanFrameViaCanvas();
            }).catch(function () {
                isDetecting = false;
                scanFrameViaCanvas();
            });
        } else {
            scanFrameViaCanvas();
        }
    }

    function startCamera() {
        stopCamera();
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            showStatus("Kamera tidak didukung di browser ini. Ketuk Galeri untuk memilih foto QRIS.", false);
            return;
        }

        showStatus("Membuka kamera...", false);

        const primaryConstraints = {
            video: {
                facingMode: { ideal: "environment" },
                width: { ideal: 1280 },
                height: { ideal: 720 }
            },
            audio: false
        };

        navigator.mediaDevices.getUserMedia(primaryConstraints).catch(function () {
            return navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        }).catch(function () {
            return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }).then(function (stream) {
            if (isHandled) {
                stream.getTracks().forEach(function (t) { t.stop(); });
                return;
            }
            mediaStream = stream;
            const tracks = stream.getVideoTracks();
            videoTrack = tracks.length > 0 ? tracks[0] : null;

            videoEl.muted = true;
            videoEl.playsInline = true;
            videoEl.setAttribute("muted", "");
            videoEl.setAttribute("playsinline", "");
            videoEl.srcObject = stream;

            const playPromise = videoEl.play();
            if (playPromise && typeof playPromise.then === "function") {
                return playPromise.then(function () {
                    showStatus("", false);
                    isScanning = true;
                    rafId = requestAnimationFrame(scanVideoFrame);
                });
            }
            showStatus("", false);
            isScanning = true;
            rafId = requestAnimationFrame(scanVideoFrame);
        }).catch(function () {
            showStatus("Izin kamera diperlukan untuk memindai QRIS, atau gunakan tombol Galeri.", true);
        });
    }

    function toggleFlash() {
        if (!videoTrack || typeof videoTrack.applyConstraints !== "function") {
            SeaBankUtils.showToast("Flash tidak tersedia saat kamera belum aktif");
            return;
        }
        try {
            const caps = videoTrack.getCapabilities ? videoTrack.getCapabilities() : {};
            if (!caps || !caps.torch) {
                SeaBankUtils.showToast("Flash tidak didukung di perangkat ini");
                return;
            }
            const nextState = !torchEnabled;
            videoTrack.applyConstraints({ advanced: [{ torch: nextState }] }).then(function () {
                torchEnabled = nextState;
                if (btnFlash) {
                    if (torchEnabled) {
                        btnFlash.classList.add("active");
                    } else {
                        btnFlash.classList.remove("active");
                    }
                }
            }).catch(function () {
                SeaBankUtils.showToast("Gagal menyalakan flash");
            });
        } catch (e) {
            SeaBankUtils.showToast("Flash tidak didukung di perangkat ini");
        }
    }

    function decodeGalleryImage(img) {
        const ctx = canvasEl.getContext("2d", { willReadFrequently: true });
        if (!ctx) return Promise.resolve(null);

        function tryJsQROnCanvas() {
            const scales = [1200, 800, 500];
            for (let i = 0; i < scales.length; i++) {
                const maxDim = scales[i];
                const ratio = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
                const cw = Math.max(1, Math.round(img.naturalWidth * ratio));
                const ch = Math.max(1, Math.round(img.naturalHeight * ratio));
                canvasEl.width = cw;
                canvasEl.height = ch;
                ctx.drawImage(img, 0, 0, cw, ch);

                const rawImgData = ctx.getImageData(0, 0, cw, ch);
                const direct = decodeWithJsQR(rawImgData);
                if (direct) return direct;

                const blue = decodeWithJsQR(extractBlueChannel(rawImgData));
                if (blue) return blue;

                const boosted = decodeWithJsQR(boostContrast(rawImgData));
                if (boosted) return boosted;
            }

            const minSide = Math.min(img.naturalWidth, img.naturalHeight);
            const cropW = Math.round(minSide * 0.78);
            const sx = Math.round((img.naturalWidth - cropW) / 2);
            const sy = Math.round((img.naturalHeight - cropW) / 2);
            const outSize = Math.min(cropW, 800);
            canvasEl.width = outSize;
            canvasEl.height = outSize;
            ctx.drawImage(img, sx, sy, cropW, cropW, 0, 0, outSize, outSize);

            const cropData = ctx.getImageData(0, 0, outSize, outSize);
            return decodeWithJsQR(cropData) || decodeWithJsQR(extractBlueChannel(cropData)) || decodeWithJsQR(boostContrast(cropData));
        }

        if (nativeDetector) {
            return nativeDetector.detect(img).then(function (barcodes) {
                if (barcodes && barcodes.length > 0 && barcodes[0].rawValue) {
                    return barcodes[0].rawValue;
                }
                return tryJsQROnCanvas();
            }).catch(function () {
                return tryJsQROnCanvas();
            });
        }

        return Promise.resolve(tryJsQROnCanvas());
    }

    function handleGalleryFile(file) {
        if (!file) return;
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();

        img.onload = function () {
            decodeGalleryImage(img).then(function (decoded) {
                URL.revokeObjectURL(objectUrl);
                if (!decoded) {
                    SeaBankUtils.showToast("Kode QRIS tidak terdeteksi pada gambar");
                    return;
                }
                const parsed = SeaBankQRIS.parse(decoded);
                if (!parsed.valid) {
                    SeaBankUtils.showToast("Gambar bukan kode QRIS yang valid");
                    return;
                }
                handleDecodedText(decoded);
            });
        };

        img.onerror = function () {
            URL.revokeObjectURL(objectUrl);
            SeaBankUtils.showToast("Gagal memuat gambar");
        };

        img.src = objectUrl;
    }

    document.addEventListener("DOMContentLoaded", function () {
        if (btnBack) {
            btnBack.addEventListener("click", function () {
                stopCamera();
                window.location.href = "index.html";
            });
        }

        if (btnRetry) {
            btnRetry.addEventListener("click", startCamera);
        }

        if (btnFlash) {
            btnFlash.addEventListener("click", toggleFlash);
        }

        if (btnGallery && galleryInput) {
            btnGallery.addEventListener("click", function () {
                galleryInput.value = "";
                galleryInput.click();
            });

            galleryInput.addEventListener("change", function (e) {
                const file = e.target.files && e.target.files[0];
                if (file) {
                    handleGalleryFile(file);
                }
            });
        }

        startCamera();
        SeaBankUtils.registerServiceWorker("./sw.js");
    });

    window.addEventListener("pagehide", stopCamera);
    window.addEventListener("beforeunload", stopCamera);
})();
