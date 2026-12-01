(function () {
    let isBalanceVisible = false;
    let currentTotal = "0";
    let currentTabungan = "0";
    let currentDeposito = "0";
    let deferredPWAPrompt = null;

    const totalSaldoEl = document.getElementById("totalSaldoValue");
    const tabunganEl = document.getElementById("tabunganValue");
    const depositoEl = document.getElementById("depositoValue");
    const eyeIconEl = document.getElementById("eyeIcon");
    const pwaBanner = document.getElementById("pwaInstallBanner");
    const btnInstall = document.getElementById("btnPwaInstall");
    const btnDismiss = document.getElementById("btnPwaDismiss");
    const sayaModalOverlay = document.getElementById("sayaModalOverlay");

    const EYE_OPEN_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`;
    const EYE_CLOSED_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`;

    function refreshDataUI() {
        const user = SeaBankDB.getUser();
        const tabunganNum = typeof user.tabungan === "number" ? user.tabungan : 0;
        const depositoNum = typeof user.deposito === "number" ? user.deposito : 0;
        const total = typeof user.totalSaldo === "number" ? user.totalSaldo : (tabunganNum + depositoNum);

        currentTotal = total.toLocaleString("id-ID");
        currentTabungan = tabunganNum.toLocaleString("id-ID");
        currentDeposito = depositoNum.toLocaleString("id-ID");

        const displayNameEl = document.getElementById("userDisplayName");
        if (displayNameEl) {
            displayNameEl.textContent = user.shortName || user.name || "-";
        }

        const accDisplayEl = document.getElementById("userAccountNoDisplay");
        if (accDisplayEl) {
            accDisplayEl.textContent = "No. Rekening: " + (user.accountNo || "-");
        }

        if (isBalanceVisible) {
            if (totalSaldoEl) totalSaldoEl.textContent = currentTotal;
            if (tabunganEl) tabunganEl.textContent = "Rp " + currentTabungan;
            if (depositoEl) depositoEl.textContent = "Rp " + currentDeposito;
        } else {
            if (totalSaldoEl) totalSaldoEl.textContent = "******";
            if (tabunganEl) tabunganEl.textContent = "Rp ****";
            if (depositoEl) depositoEl.textContent = "Rp ****";
        }

        renderTransactions();
        renderRecentTransfers();
    }

    function renderTransactions() {
        const txList = SeaBankDB.getTransactions();
        const container = document.getElementById("transactionList");
        if (!container) return;
        if (txList.length === 0) {
            container.innerHTML = '<div class="empty-state">Belum ada riwayat transaksi</div>';
            return;
        }

        container.innerHTML = txList.map(function (tx) {
            const isPos = tx.type === "in";
            const sign = isPos ? "+Rp " : "-Rp ";
            const amountFormatted = sign + (tx.amount || 0).toLocaleString("id-ID");
            const posClass = isPos ? " positive" : "";
            let iconHtml = `
                <svg width="38" height="38" viewBox="0 0 24 24" class="flex-shrink-0">
                    <use href="#user-avatar-icon" />
                </svg>`;
            if (tx.category === "pinjaman") {
                iconHtml = `
                    <div class="tx-icon-circle">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="#FFFFFF">
                            <circle cx="12" cy="12" r="7" fill="none" stroke="#FFFFFF" stroke-width="2" />
                            <line x1="9" y1="12" x2="15" y2="12" stroke="#FFFFFF" stroke-width="2" stroke-linecap="round" />
                        </svg>
                    </div>`;
            } else if (tx.category === "qris" || (tx.method || "").toUpperCase() === "QRIS") {
                iconHtml = `
                    <div class="merchant-icon-box">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="#FFFFFF">
                            <path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v4h5a1 1 0 0 1 1 1v11h-6v-4h-3v4H4zm3-13v2h2V8H7zm0 4v2h2v-2H7zm0 4v2h2v-2H7zm4-8v2h2V8h-2zm0 4v2h2v-2h-2zm5 0v2h2v-2h-2zm0 4v2h2v-2h-2z" />
                        </svg>
                    </div>`;
            } else if (tx.category === "shopeepay" || (tx.title || "").toLowerCase().includes("shopee")) {
                iconHtml = `
                    <div class="shopee-icon-box">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="#FFFFFF">
                            <path d="M19 7h-3V6a4 4 0 0 0-8 0v1H5a1 1 0 0 0-1 1v11a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V8a1 1 0 0 0-1-1zm-9-1a2 2 0 0 1 4 0v1h-4V6zm7 8.5c0 1.5-1.2 2.5-3 2.5-1.5 0-2.5-.8-2.8-1.8l1.4-.6c.2.5.7.9 1.4.9.8 0 1.3-.4 1.3-1s-.5-.9-1.5-1.2c-1.8-.5-2.8-1.2-2.8-2.6 0-1.4 1.2-2.4 2.8-2.4 1.4 0 2.3.7 2.6 1.6l-1.3.6c-.2-.4-.6-.7-1.3-.7-.7 0-1.2.4-1.2.9s.4.8 1.4 1.1c1.9.5 2.9 1.2 2.9 2.7z" />
                        </svg>
                    </div>`;
            }
            const resolvedId = tx.txId || tx.id || "";
            return `
                <div class="tx-item" data-tx-id="${encodeURIComponent(resolvedId)}" title="Lihat Rincian Transaksi">
                    <div class="tx-left">
                        ${iconHtml}
                        <div>
                            <div class="tx-title">${tx.title || tx.recipientName || 'Transaksi'}</div>
                            <div class="tx-desc">${tx.desc || 'Transfer'}</div>
                            <div class="tx-date">${tx.date || ''}</div>
                        </div>
                    </div>
                    <div class="tx-amount${posClass}">${amountFormatted}</div>
                </div>
            `;
        }).join("");

        container.querySelectorAll(".tx-item").forEach(function (item) {
            item.addEventListener("click", function () {
                const txId = item.getAttribute("data-tx-id");
                if (txId) {
                    window.location.href = "receipt.html?txid=" + txId;
                } else {
                    window.location.href = "receipt.html";
                }
            });
        });
    }

    function renderRecentTransfers() {
        const recList = SeaBankDB.getRecentTransfers();
        const container = document.getElementById("recentTransfersList");
        if (!container) return;
        if (recList.length === 0) {
            container.innerHTML = '<div class="empty-state">Belum ada transfer terakhir</div>';
            return;
        }

        container.innerHTML = recList.map(function (item) {
            let iconHtml = `
                <svg width="38" height="38" viewBox="0 0 24 24" class="flex-shrink-0">
                    <use href="#user-avatar-icon" />
                </svg>`;
            if (item.iconType === "shopee") {
                iconHtml = `
                    <div class="shopee-icon-box">
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="#FFFFFF">
                            <path d="M19 7h-3V6a4 4 0 0 0-8 0v1H5a1 1 0 0 0-1 1v11a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V8a1 1 0 0 0-1-1zm-9-1a2 2 0 0 1 4 0v1h-4V6zm7 8.5c0 1.5-1.2 2.5-3 2.5-1.5 0-2.5-.8-2.8-1.8l1.4-.6c.2.5.7.9 1.4.9.8 0 1.3-.4 1.3-1s-.5-.9-1.5-1.2c-1.8-.5-2.8-1.2-2.8-2.6 0-1.4 1.2-2.4 2.8-2.4 1.4 0 2.3.7 2.6 1.6l-1.3.6c-.2-.4-.6-.7-1.3-.7-.7 0-1.2.4-1.2.9s.4.8 1.4 1.1c1.9.5 2.9 1.2 2.9 2.7z" />
                        </svg>
                    </div>`;
            } else if (item.iconType === "merchant") {
                iconHtml = `
                    <div class="merchant-icon-box">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="#FFFFFF">
                            <path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v4h5a1 1 0 0 1 1 1v11h-6v-4h-3v4H4zm3-13v2h2V8H7zm0 4v2h2v-2H7zm0 4v2h2v-2H7zm4-8v2h2V8h-2zm0 4v2h2v-2h-2zm5 0v2h2v-2h-2zm0 4v2h2v-2h-2z" />
                        </svg>
                    </div>`;
            }
            let subDetail = `<span>${item.bank || 'Bank'}: ${item.accountNo || ''}</span>`;
            if (item.iconType === "seabank" || (item.bank && item.bank.toLowerCase() === "seabank")) {
                subDetail = `
                    <svg width="14" height="15" viewBox="0 0 74 81">
                        <use href="#seabank-icon" />
                    </svg>
                    <span>SeaBank: ${item.accountNo || ''}</span>`;
            }
            return `
                <div class="transfer-item" data-rec-name="${encodeURIComponent(item.name || '')}" data-rec-acc="${encodeURIComponent(item.accountNo || '')}" data-rec-bank="${encodeURIComponent(item.bank || '')}" data-rec-city="${encodeURIComponent(item.city || '')}" data-rec-type="${encodeURIComponent(item.iconType || '')}">
                    ${iconHtml}
                    <div>
                        <div class="transfer-detail-title">${item.name || ''}</div>
                        <div class="transfer-detail-sub">
                            ${subDetail}
                        </div>
                    </div>
                </div>
            `;
        }).join("");

        container.querySelectorAll(".transfer-item").forEach(function (item) {
            item.addEventListener("click", function () {
                const name = item.getAttribute("data-rec-name");
                const acc = item.getAttribute("data-rec-acc");
                const bank = item.getAttribute("data-rec-bank");
                const city = item.getAttribute("data-rec-city");
                const type = item.getAttribute("data-rec-type");
                let url = "transfer.html?name=" + name;
                if (acc) url += "&acc=" + acc;
                if (bank) url += "&bank=" + bank;
                if (city) url += "&city=" + city;
                if (type) url += "&type=" + type;
                window.location.href = url;
            });
        });
    }

    function toggleBalanceVisibility() {
        isBalanceVisible = !isBalanceVisible;
        if (isBalanceVisible) {
            if (totalSaldoEl) totalSaldoEl.textContent = currentTotal;
            if (tabunganEl) tabunganEl.textContent = "Rp " + currentTabungan;
            if (depositoEl) depositoEl.textContent = "Rp " + currentDeposito;
            if (eyeIconEl) eyeIconEl.innerHTML = EYE_OPEN_SVG;
        } else {
            if (totalSaldoEl) totalSaldoEl.textContent = "******";
            if (tabunganEl) tabunganEl.textContent = "Rp ****";
            if (depositoEl) depositoEl.textContent = "Rp ****";
            if (eyeIconEl) eyeIconEl.innerHTML = EYE_CLOSED_SVG;
        }
    }

    function copyAccountNo() {
        const user = SeaBankDB.getUser();
        const accNo = user.cleanAccountNo || (user.accountNo || "").replace(/\s+/g, "");
        SeaBankUtils.copyText(accNo, "Nomor rekening berhasil disalin");
    }

    function scrollToTransactions() {
        const el = document.getElementById("historySection");
        if (el) {
            el.scrollIntoView({ behavior: "smooth" });
        }
    }

    function openSayaModal() {
        const user = SeaBankDB.getUser();
        const fName = document.getElementById("inputUserFullName");
        const sName = document.getElementById("inputUserShortName");
        const aNo = document.getElementById("inputUserAccountNo");
        const tab = document.getElementById("inputTabungan");
        const dep = document.getElementById("inputDeposito");

        if (fName) fName.value = user.name || "";
        if (sName) sName.value = user.shortName || "";
        if (aNo) aNo.value = user.accountNo || "";
        if (tab) tab.value = user.tabungan !== undefined ? user.tabungan : 0;
        if (dep) dep.value = user.deposito !== undefined ? user.deposito : 0;

        if (sayaModalOverlay) {
            sayaModalOverlay.classList.add("active");
        }
    }

    function closeSayaModal() {
        if (sayaModalOverlay) {
            sayaModalOverlay.classList.remove("active");
        }
    }

    function saveSayaSettings() {
        const existing = SeaBankDB.getUser();
        const fNameEl = document.getElementById("inputUserFullName");
        const sNameEl = document.getElementById("inputUserShortName");
        const aNoEl = document.getElementById("inputUserAccountNo");
        const tabEl = document.getElementById("inputTabungan");
        const depEl = document.getElementById("inputDeposito");

        const fullName = (fNameEl ? fNameEl.value.trim() : "") || existing.name || "";
        const shortNameInput = sNameEl ? sNameEl.value.trim() : "";
        const accountNo = (aNoEl ? aNoEl.value.trim() : "") || existing.accountNo || "";
        const tabungan = tabEl ? (parseInt(tabEl.value, 10) || 0) : 0;
        const deposito = depEl ? (parseInt(depEl.value, 10) || 0) : 0;

        if (!fullName || !accountNo) {
            alert("Harap isi nama lengkap dan nomor rekening.");
            return;
        }

        const resolvedShort = shortNameInput || (fullName.length > 15 ? fullName.substring(0, 15) + "..." : fullName);

        SeaBankDB.saveUser({
            name: fullName,
            shortName: resolvedShort,
            accountNo: accountNo,
            cleanAccountNo: accountNo.replace(/\s+/g, ""),
            tabungan: tabungan,
            deposito: deposito,
            totalSaldo: tabungan + deposito
        });

        closeSayaModal();
        SeaBankUtils.showToast("Pengaturan profil berhasil disimpan");
    }

    function addNewRecentTransfer() {
        const nameEl = document.getElementById("inputNewRecName");
        const bankEl = document.getElementById("inputNewRecBank");
        const accEl = document.getElementById("inputNewRecAcc");

        const name = nameEl ? nameEl.value.trim() : "";
        const bank = (bankEl ? bankEl.value.trim() : "") || "SeaBank";
        const acc = accEl ? accEl.value.trim() : "";

        if (!name || !acc) {
            alert("Harap isi nama dan nomor rekening.");
            return;
        }

        const iconType = bank.toLowerCase().includes("sea") ? "seabank" : (bank.toLowerCase().includes("shopee") ? "shopee" : "user");
        SeaBankDB.addRecentTransfer({
            name: name,
            bank: bank,
            accountNo: acc,
            iconType: iconType
        });

        if (nameEl) nameEl.value = "";
        if (bankEl) bankEl.value = "";
        if (accEl) accEl.value = "";
        SeaBankUtils.showToast("Kontak transfer berhasil ditambahkan");
    }

    function addNewTransactionFromModal() {
        const titleEl = document.getElementById("inputNewTxTitle");
        const descEl = document.getElementById("inputNewTxDesc");
        const amountEl = document.getElementById("inputNewTxAmount");
        const typeEl = document.getElementById("inputNewTxType");

        const title = titleEl ? titleEl.value.trim() : "";
        const desc = (descEl ? descEl.value.trim() : "") || "Transfer";
        const amount = amountEl ? (parseInt(amountEl.value, 10) || 0) : 0;
        const type = typeEl ? typeEl.value : "out";

        if (!title || amount <= 0) {
            alert("Harap isi judul transaksi dan nominal yang valid.");
            return;
        }

        const now = new Date();
        const dateStr = SeaBankUtils.formatDateTime(now);
        const lowerTitle = title.toLowerCase();
        const lowerDesc = desc.toLowerCase();
        let category = "seabank";
        let method = "SeaBank Transfer";
        let refNo = "";
        let product = "";

        if (lowerTitle.includes("pinjam")) {
            category = "pinjaman";
            method = "SeaBank Pinjam";
        } else if (lowerTitle.includes("qris") || lowerDesc.includes("qris")) {
            category = "qris";
            method = "QRIS";
            refNo = SeaBankUtils.generateRefNo("qris");
        } else if (lowerTitle.includes("shopee") || lowerDesc.includes("shopee")) {
            category = "shopeepay";
            method = "SeaBank Bayar Instan";
            refNo = SeaBankUtils.generateRefNo("shopeepay");
            product = "Top up ShopeePay";
        }

        const txIdStr = SeaBankUtils.generateTxId(now, category === "shopeepay" ? "shopeepay" : "standard");

        SeaBankDB.addTransaction({
            id: txIdStr,
            txId: txIdStr,
            title: title,
            desc: desc,
            amount: amount,
            type: type,
            category: category,
            method: method,
            refNo: refNo,
            product: product,
            terminalId: category === "qris" ? "A01" : "",
            date: dateStr,
            timestamp: now.getTime(),
            recipientName: title
        });

        if (titleEl) titleEl.value = "";
        if (descEl) descEl.value = "";
        if (amountEl) amountEl.value = "";
        SeaBankUtils.showToast("Riwayat transaksi berhasil ditambahkan");
    }

    function syncFromRTDB() {
        SeaBankDB.refreshFromCloud();
        closeSayaModal();
        SeaBankUtils.showToast("Data disinkronkan dari RTDB");
    }

    function triggerInstallFlow() {
        if (deferredPWAPrompt) {
            deferredPWAPrompt.prompt();
            deferredPWAPrompt.userChoice.then(function () {
                deferredPWAPrompt = null;
                if (pwaBanner) pwaBanner.style.display = "none";
            });
        } else {
            const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) && !window.MSStream;
            if (isIOS) {
                alert("Cara Pasang di iPhone/iPad (Safari iOS):\n1. Ketuk ikon 'Bagikan' (kotak dengan panah ke atas) di bilah bawah Safari.\n2. Gulir ke bawah lalu ketuk 'Tambah ke Layar Utama' (Add to Home Screen).\n3. Ketuk 'Tambah' di pojok kanan atas.");
            } else {
                alert("Cara Pasang Aplikasi (PWA):\n1. Buka menu browser Anda (ikon titik tiga di pojok kanan atas).\n2. Pilih menu 'Instal Aplikasi' atau 'Tambahkan ke Layar Utama'.\n3. Konfirmasi instalasi untuk pengalaman layar penuh.");
            }
        }
    }

    function initTopBannerCarousel() {
        const track = document.getElementById("topBannerTrack");
        const dotsWrap = document.getElementById("topBannerDots");
        if (!track || !dotsWrap) return;

        const dots = Array.from(dotsWrap.querySelectorAll(".banner-dot"));
        const totalSlides = dots.length;
        if (totalSlides === 0) return;

        let activeIndex = 0;
        let autoTimer = null;

        function setActiveDot(index) {
            activeIndex = index;
            dots.forEach(function (dot, i) {
                if (i === index) {
                    dot.classList.add("active");
                } else {
                    dot.classList.remove("active");
                }
            });
        }

        function goToSlide(index) {
            const targetIndex = ((index % totalSlides) + totalSlides) % totalSlides;
            const slideWidth = track.clientWidth;
            track.scrollTo({ left: targetIndex * slideWidth, behavior: "smooth" });
            setActiveDot(targetIndex);
        }

        function startAutoSlide() {
            stopAutoSlide();
            autoTimer = setInterval(function () {
                goToSlide(activeIndex + 1);
            }, 4000);
        }

        function stopAutoSlide() {
            if (autoTimer) {
                clearInterval(autoTimer);
                autoTimer = null;
            }
        }

        track.addEventListener("scroll", function () {
            const slideWidth = track.clientWidth;
            if (slideWidth <= 0) return;
            const idx = Math.round(track.scrollLeft / slideWidth);
            if (idx !== activeIndex && idx >= 0 && idx < totalSlides) {
                setActiveDot(idx);
            }
        });

        dotsWrap.addEventListener("click", function (e) {
            const dot = e.target.closest(".banner-dot");
            if (!dot) return;
            const idx = parseInt(dot.getAttribute("data-slide"), 10);
            if (!isNaN(idx)) {
                goToSlide(idx);
                startAutoSlide();
            }
        });

        track.addEventListener("touchstart", stopAutoSlide, { passive: true });
        track.addEventListener("touchend", startAutoSlide, { passive: true });
        track.addEventListener("mouseenter", stopAutoSlide);
        track.addEventListener("mouseleave", startAutoSlide);

        startAutoSlide();
    }

    document.addEventListener("DOMContentLoaded", function () {
        refreshDataUI();
        initTopBannerCarousel();

        const btnToggleBalance = document.getElementById("btnToggleBalance");
        if (btnToggleBalance) {
            btnToggleBalance.addEventListener("click", toggleBalanceVisibility);
        }

        const btnScrollHistory = document.getElementById("btnScrollHistory");
        if (btnScrollHistory) {
            btnScrollHistory.addEventListener("click", scrollToTransactions);
        }

        const userProfileArea = document.getElementById("userProfileArea");
        if (userProfileArea) {
            userProfileArea.addEventListener("click", openSayaModal);
        }

        const btnCopyAccountNo = document.getElementById("btnCopyAccountNo");
        if (btnCopyAccountNo) {
            btnCopyAccountNo.addEventListener("click", function (e) {
                e.stopPropagation();
                copyAccountNo();
            });
        }

        const btnNavTransfer = document.getElementById("btnNavTransfer");
        if (btnNavTransfer) {
            btnNavTransfer.addEventListener("click", function () {
                window.location.href = "transfer.html";
            });
        }

        const btnNavQris = document.getElementById("btnNavQris");
        if (btnNavQris) {
            btnNavQris.addEventListener("click", function () {
                window.location.href = "qris.html";
            });
        }

        const btnFeatureTransfer = document.getElementById("btnFeatureTransfer");
        if (btnFeatureTransfer) {
            btnFeatureTransfer.addEventListener("click", function () {
                window.location.href = "transfer.html";
            });
        }

        const btnNavSaya = document.getElementById("btnNavSaya");
        if (btnNavSaya) {
            btnNavSaya.addEventListener("click", openSayaModal);
        }

        const btnManageTx = document.getElementById("btnManageTx");
        if (btnManageTx) {
            btnManageTx.addEventListener("click", openSayaModal);
        }

        const btnManageRecent = document.getElementById("btnManageRecent");
        if (btnManageRecent) {
            btnManageRecent.addEventListener("click", openSayaModal);
        }

        const btnCloseSayaModal = document.getElementById("btnCloseSayaModal");
        if (btnCloseSayaModal) {
            btnCloseSayaModal.addEventListener("click", closeSayaModal);
        }

        if (sayaModalOverlay) {
            sayaModalOverlay.addEventListener("click", function (e) {
                if (e.target === sayaModalOverlay) {
                    closeSayaModal();
                }
            });
        }

        const btnSaveSayaSettings = document.getElementById("btnSaveSayaSettings");
        if (btnSaveSayaSettings) {
            btnSaveSayaSettings.addEventListener("click", saveSayaSettings);
        }

        const btnAddRecentTransfer = document.getElementById("btnAddRecentTransfer");
        if (btnAddRecentTransfer) {
            btnAddRecentTransfer.addEventListener("click", addNewRecentTransfer);
        }

        const btnAddTransactionModal = document.getElementById("btnAddTransactionModal");
        if (btnAddTransactionModal) {
            btnAddTransactionModal.addEventListener("click", addNewTransactionFromModal);
        }

        const btnSyncRTDB = document.getElementById("btnSyncRTDB");
        if (btnSyncRTDB) {
            btnSyncRTDB.addEventListener("click", syncFromRTDB);
        }

        if (btnInstall) {
            btnInstall.addEventListener("click", triggerInstallFlow);
        }

        if (btnDismiss) {
            btnDismiss.addEventListener("click", function () {
                if (pwaBanner) pwaBanner.style.display = "none";
                localStorage.setItem("pwa_dismissed", "true");
            });
        }

        const isStandalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
        if (!isStandalone && pwaBanner && localStorage.getItem("pwa_dismissed") !== "true") {
            const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
            if (isMobile) {
                pwaBanner.style.display = "flex";
            }
        }

        SeaBankUtils.registerServiceWorker('./sw.js');
    });

    window.addEventListener("beforeinstallprompt", function (e) {
        e.preventDefault();
        deferredPWAPrompt = e;
        const isStandalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
        if (!isStandalone && pwaBanner && localStorage.getItem("pwa_dismissed") !== "true") {
            pwaBanner.style.display = "flex";
        }
    });

    window.addEventListener("appinstalled", function () {
        deferredPWAPrompt = null;
        if (pwaBanner) pwaBanner.style.display = "none";
    });

    SeaBankDB.onDataChange(function () {
        refreshDataUI();
    });
})();
