(function () {
    let rawAmount = "";
    let currentState = {
        mode: "qris",
        name: "",
        bank: "",
        acquirerFull: "",
        accountNo: "",
        city: "",
        terminalId: "",
        nmid: "",
        iconType: "merchant"
    };

    const display = document.getElementById("amountDisplay");
    let bc = null;

    const USER_AVATAR_HTML = `<svg width="38" height="38" viewBox="0 0 24 24" class="flex-shrink-0"><use href="#user-avatar-icon"/></svg>`;
    const MERCHANT_AVATAR_HTML = `<div class="icon-circle"><svg width="20" height="20" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v4h5a1 1 0 0 1 1 1v11h-6v-4h-3v4H4zm3-13v2h2V8H7zm0 4v2h2v-2H7zm0 4v2h2v-2H7zm4-8v2h2V8h-2zm0 4v2h2v-2h-2zm5 0v2h2v-2h-2zm0 4v2h2v-2h-2z"/></svg></div>`;
    const SHOPEE_AVATAR_HTML = `<div class="shopee-icon-box"><svg width="22" height="22" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M19 7h-3V6a4 4 0 0 0-8 0v1H5a1 1 0 0 0-1 1v11a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V8a1 1 0 0 0-1-1zm-9-1a2 2 0 0 1 4 0v1h-4V6zm7 8.5c0 1.5-1.2 2.5-3 2.5-1.5 0-2.5-.8-2.8-1.8l1.4-.6c.2.5.7.9 1.4.9.8 0 1.3-.4 1.3-1s-.5-.9-1.5-1.2c-1.8-.5-2.8-1.2-2.8-2.6 0-1.4 1.2-2.4 2.8-2.4 1.4 0 2.3.7 2.6 1.6l-1.3.6c-.2-.4-.6-.7-1.3-.7-.7 0-1.2.4-1.2.9s.4.8 1.4 1.1c1.9.5 2.9 1.2 2.9 2.7z"/></svg></div>`;
    const SEABANK_MINI_ICON_HTML = `<svg width="15" height="16" viewBox="0 0 74 81" class="flex-shrink-0"><use href="#seabank-icon"/></svg>`;

    try {
        if (typeof BroadcastChannel !== "undefined") {
            bc = new BroadcastChannel("transfer_sync");
        }
    } catch (e) { }

    function setHidden(el, shouldHide) {
        if (!el) return;
        if (shouldHide) {
            el.classList.add("is-hidden");
        } else {
            el.classList.remove("is-hidden");
        }
    }

    function normalizeAcquirerDisplay(bankLabel) {
        const cleaned = String(bankLabel || "").trim();
        if (!cleaned) return { short: "QRIS", full: "QRIS" };
        const upper = cleaned.toUpperCase();
        if (upper.startsWith("BANK ") && upper.length > 5) {
            const shortOnly = upper.slice(5).trim();
            if (shortOnly.length <= 5 || shortOnly === "MANDIRI" || shortOnly === "DANAMON" || shortOnly === "PERMATA" || shortOnly === "MEGA" || shortOnly === "NOBU" || shortOnly === "CIMB NIAGA" || shortOnly === "OCBC NISP") {
                return { short: shortOnly, full: upper };
            }
        }
        return { short: cleaned, full: cleaned };
    }

    function detectTransferMode(params, name, bank, iconType) {
        const explicitMode = (params.get("mode") || "").toLowerCase();
        if (explicitMode === "qris" || explicitMode === "seabank" || explicitMode === "other") {
            return explicitMode;
        }
        const lowerBank = (bank || "").toLowerCase();
        const lowerType = (iconType || "").toLowerCase();

        if (lowerType === "merchant") {
            return "qris";
        }
        if (lowerType === "seabank" || lowerBank === "seabank" || lowerBank.includes("seabank")) {
            return "seabank";
        }
        if (bank) {
            return "other";
        }
        return "qris";
    }

    function updateDisplay() {
        if (!display) return;
        if (!rawAmount || rawAmount === "0") {
            display.textContent = "0";
            display.classList.remove("active");
        } else {
            const num = parseInt(rawAmount, 10);
            display.textContent = num.toLocaleString("id-ID");
            display.classList.add("active");
        }
    }

    function syncAmount() {
        const val = rawAmount && parseInt(rawAmount, 10) > 0 ? rawAmount : "0";
        try {
            localStorage.setItem("transfer_nominal", val);
            localStorage.setItem("transfer_time", Date.now().toString());
        } catch (e) { }

        try {
            if (bc) {
                bc.postMessage({ amount: val });
            }
        } catch (e) { }
    }

    function addDigit(digit) {
        if (digit === "0" || digit === "000") {
            if (!rawAmount || rawAmount === "0") {
                return;
            }
        }
        if (rawAmount.length >= 11) return;

        rawAmount += digit;
        updateDisplay();
        syncAmount();
    }

    function deleteDigit() {
        if (rawAmount.length > 0) {
            rawAmount = rawAmount.slice(0, -1);
            if (rawAmount === "0") rawAmount = "";
        }
        updateDisplay();
        syncAmount();
    }

    function submitAmount() {
        const parsedAmount = parseInt(rawAmount, 10);
        if (!rawAmount || isNaN(parsedAmount) || parsedAmount <= 0) {
            return;
        }
        const finalName = (currentState.name || "").trim();
        if (!finalName) {
            return;
        }

        const amountToSubmit = String(parsedAmount);
        const now = new Date();
        const isQris = currentState.mode === "qris";
        const isSeabank = currentState.mode === "seabank";
        const isShopeePay = !isQris && (currentState.iconType === "shopee" || (currentState.bank || "").toLowerCase().includes("shopee"));

        const lockedTime = SeaBankUtils.formatDateTime(now);
        const lockedTxId = SeaBankUtils.generateTxId(now, isShopeePay ? "shopeepay" : "standard");

        try {
            localStorage.setItem("transfer_nominal", amountToSubmit);
            localStorage.setItem("transfer_time_locked", lockedTime);
            localStorage.setItem("transfer_tx_id", lockedTxId);
            localStorage.setItem("transfer_timestamp", now.getTime().toString());
        } catch (e) { }

        try {
            if (bc) {
                bc.postMessage({
                    amount: amountToSubmit,
                    time: lockedTime,
                    txId: lockedTxId
                });
            }
        } catch (e) { }

        const finalCity = currentState.city || "";
        const finalBankShort = currentState.bank || (isSeabank ? "SeaBank" : "");
        const finalAcquirerFull = currentState.acquirerFull || finalBankShort;
        const finalAcc = currentState.accountNo || "";
        const finalTerminal = currentState.terminalId || "";

        let txDesc = "Transfer " + finalBankShort;
        let txCategory = "transfer";
        let txMethod = "BI-FAST";
        let txRefNo = SeaBankUtils.generateRefNo("bifast");
        let txProduct = "";

        if (isQris) {
            txDesc = "Pembayaran QRIS";
            txCategory = "qris";
            txMethod = "QRIS";
            txRefNo = SeaBankUtils.generateRefNo("qris");
        } else if (isSeabank) {
            txDesc = "Transfer SeaBank";
            txCategory = "seabank";
            txMethod = "SeaBank Transfer";
            txRefNo = "";
        } else if (isShopeePay) {
            txDesc = "Top up ShopeePay";
            txCategory = "shopeepay";
            txMethod = "SeaBank Bayar Instan";
            txRefNo = SeaBankUtils.generateRefNo("shopeepay");
            txProduct = "Top up ShopeePay";
        }

        try {
            SeaBankDB.addTransaction({
                id: lockedTxId,
                title: finalName,
                desc: txDesc,
                amount: parsedAmount,
                type: "out",
                category: txCategory,
                method: txMethod,
                product: txProduct,
                date: lockedTime,
                timestamp: now.getTime(),
                txId: lockedTxId,
                recipientName: finalName,
                recipientCity: finalCity,
                recipientAccount: finalAcc,
                acquirer: finalAcquirerFull,
                acquirerShort: finalBankShort,
                acquirerPan: isQris ? finalAcc : "",
                terminalId: isQris ? finalTerminal : "",
                refNo: txRefNo
            });

            SeaBankDB.addRecentTransfer({
                name: finalName,
                bank: finalBankShort,
                acquirerFull: finalAcquirerFull,
                accountNo: finalAcc,
                city: finalCity,
                iconType: isQris ? "merchant" : (isSeabank ? "seabank" : (isShopeePay ? "shopee" : "user"))
            });
        } catch (e) { }

        window.location.href = "receipt.html?txid=" + encodeURIComponent(lockedTxId);
    }

    function applyModeUI() {
        const avatarWrap = document.getElementById("recipientAvatarWrap");
        const nameEl = document.getElementById("recipientName");
        const subWrap = document.getElementById("recipientSubWrap");
        const limitEl = document.getElementById("transferLimitInfo");
        const feeLabelEl = document.getElementById("feeLabel");
        const scheduleCard = document.getElementById("scheduleCard");
        const processingCard = document.getElementById("processingCard");
        const favoriteCard = document.getElementById("favoriteCard");
        const acquirerCard = document.getElementById("acquirerCard");
        const acquirerNameEl = document.getElementById("acquirerName");
        const acquirerNumEl = document.getElementById("acquirerNumber");

        if (currentState.mode === "qris") {
            if (avatarWrap) avatarWrap.innerHTML = MERCHANT_AVATAR_HTML;
            if (nameEl) nameEl.textContent = currentState.name || "-";
            if (subWrap) {
                subWrap.innerHTML = currentState.city ? `<span>${currentState.city.toUpperCase()}</span>` : "";
            }
            if (feeLabelEl) feeLabelEl.textContent = "Biaya Transaksi";
            if (acquirerNameEl) acquirerNameEl.textContent = currentState.bank || "-";
            if (acquirerNumEl) acquirerNumEl.textContent = currentState.accountNo || currentState.nmid || "";

            setHidden(limitEl, true);
            setHidden(scheduleCard, true);
            setHidden(processingCard, true);
            setHidden(favoriteCard, true);
            setHidden(acquirerCard, false);
        } else if (currentState.mode === "seabank") {
            if (avatarWrap) avatarWrap.innerHTML = USER_AVATAR_HTML;
            if (nameEl) nameEl.textContent = currentState.name || "-";
            if (subWrap) {
                subWrap.innerHTML = `${SEABANK_MINI_ICON_HTML}<span>SeaBank: ${currentState.accountNo || "-"}</span>`;
            }
            if (limitEl) limitEl.textContent = "Limit Transfer: Rp 300.000.000";
            if (feeLabelEl) feeLabelEl.textContent = "Biaya Transfer";

            setHidden(limitEl, false);
            setHidden(scheduleCard, false);
            setHidden(processingCard, true);
            setHidden(favoriteCard, false);
            setHidden(acquirerCard, true);
        } else {
            if (avatarWrap) {
                avatarWrap.innerHTML = currentState.iconType === "shopee" ? SHOPEE_AVATAR_HTML : USER_AVATAR_HTML;
            }
            if (nameEl) nameEl.textContent = currentState.name || "-";
            if (subWrap) {
                const subBank = currentState.bank || "";
                const subAcc = currentState.accountNo || "";
                subWrap.innerHTML = `<span>${subBank}${subBank && subAcc ? ": " : ""}${subAcc}</span>`;
            }
            if (limitEl) limitEl.textContent = "Limit Transfer: Rp 10.000.000";
            if (feeLabelEl) feeLabelEl.textContent = "Biaya Transfer";

            setHidden(limitEl, false);
            setHidden(scheduleCard, false);
            setHidden(processingCard, false);
            setHidden(favoriteCard, true);
            setHidden(acquirerCard, true);
        }
    }

    function refreshInputUI() {
        const urlParams = SeaBankUtils.getQueryParams();
        const paramAmount = urlParams.get("amount");
        if (paramAmount && parseInt(paramAmount, 10) > 0 && !rawAmount) {
            rawAmount = String(parseInt(paramAmount, 10));
        }

        let name = urlParams.get("name") || "";
        let bank = urlParams.get("bank") || "";
        let acquirerFull = urlParams.get("acquirerFull") || "";
        let acc = urlParams.get("acc") || "";
        let city = urlParams.get("city") || "";
        let terminalId = urlParams.get("terminal") || "";
        let nmid = urlParams.get("nmid") || "";
        let iconType = urlParams.get("type") || "";
        const explicitMode = (urlParams.get("mode") || "").toLowerCase();

        if (!name && explicitMode === "qris" && typeof SeaBankQRIS !== "undefined") {
            const sessionQris = SeaBankQRIS.getSessionQRIS();
            if (sessionQris && sessionQris.valid) {
                name = sessionQris.merchantName;
                city = sessionQris.merchantCity;
                bank = sessionQris.acquirerShort;
                acquirerFull = sessionQris.acquirerFull;
                acc = sessionQris.merchantPanFormatted || sessionQris.nmid;
                terminalId = sessionQris.terminalId || "";
                nmid = sessionQris.nmid || "";
                iconType = "merchant";
                if (sessionQris.amount > 0 && !rawAmount) {
                    rawAmount = String(sessionQris.amount);
                }
            }
        }

        if (!name) {
            try {
                const lastTx = SeaBankDB.getLastTransaction();
                const recents = SeaBankDB.getRecentTransfers();
                if (lastTx && lastTx.recipientName) {
                    name = lastTx.recipientName;
                    bank = lastTx.acquirerShort || lastTx.acquirer || "";
                    acquirerFull = lastTx.acquirer || bank;
                    acc = lastTx.acquirerPan || lastTx.recipientAccount || "";
                    city = lastTx.recipientCity || "";
                    terminalId = lastTx.terminalId || "";
                    iconType = lastTx.method === "QRIS" ? "merchant" : (bank.toLowerCase().includes("sea") ? "seabank" : "user");
                } else if (recents.length > 0) {
                    name = recents[0].name || "";
                    bank = recents[0].bank || "";
                    acquirerFull = recents[0].acquirerFull || bank;
                    acc = recents[0].accountNo || "";
                    city = recents[0].city || "";
                    iconType = recents[0].iconType || "";
                }
            } catch (e) { }
        }

        if (!iconType && bank.toLowerCase().includes("shopee")) {
            iconType = "shopee";
        } else if (!iconType && bank.toLowerCase().includes("seabank")) {
            iconType = "seabank";
        }

        const mode = detectTransferMode(urlParams, name, bank, iconType);

        if (mode === "qris") {
            const normalized = normalizeAcquirerDisplay(bank || acquirerFull);
            bank = normalized.short;
            if (!acquirerFull) {
                acquirerFull = normalized.full;
            }
            if (typeof SeaBankQRIS !== "undefined" && /^\d{18,19}$/.test(acc.replace(/\s+/g, ""))) {
                acc = SeaBankQRIS.formatAcquirerPan(acc);
            }
        }

        currentState = {
            mode: mode,
            name: name || "",
            bank: bank || "",
            acquirerFull: acquirerFull || bank || "",
            accountNo: acc || "",
            city: city || "",
            terminalId: terminalId || "",
            nmid: nmid || "",
            iconType: iconType || (mode === "qris" ? "merchant" : "user")
        };

        applyModeUI();

        try {
            const user = SeaBankDB.getUser();
            const balEl = document.getElementById("userAvailableBalance");
            if (balEl && typeof user.tabungan === "number") {
                balEl.textContent = "Saldo Tersedia: " + SeaBankUtils.formatRupiah(user.tabungan, true);
            }
        } catch (e) { }

        updateDisplay();
    }

    document.addEventListener("DOMContentLoaded", function () {
        refreshInputUI();

        const btnBack = document.getElementById("btnBackTransfer");
        if (btnBack) {
            btnBack.addEventListener("click", function () {
                window.location.href = "index.html";
            });
        }

        const btnScheduleToggle = document.getElementById("btnScheduleToggle");
        if (btnScheduleToggle) {
            btnScheduleToggle.addEventListener("click", function () {
                const isActive = btnScheduleToggle.classList.toggle("active");
                btnScheduleToggle.setAttribute("aria-pressed", isActive ? "true" : "false");
            });
        }

        ["btnFavoriteSeabank", "btnFavoriteOther"].forEach(function (id) {
            const btn = document.getElementById(id);
            if (btn) {
                btn.addEventListener("click", function () {
                    btn.classList.toggle("active");
                });
            }
        });

        const keypad = document.getElementById("keypadGrid");
        if (keypad) {
            keypad.addEventListener("click", function (e) {
                const button = e.target.closest(".key");
                if (!button) return;
                const key = button.getAttribute("data-key");
                if (!key) return;

                if (key === "backspace") {
                    deleteDigit();
                } else if (key === "done") {
                    submitAmount();
                } else {
                    addDigit(key);
                }
            });
        }

        document.addEventListener("keydown", function (e) {
            if (e.key >= "0" && e.key <= "9") {
                addDigit(e.key);
            } else if (e.key === "Backspace") {
                deleteDigit();
            } else if (e.key === "Enter") {
                submitAmount();
            }
        });

        SeaBankUtils.registerServiceWorker("./sw.js");
    });

    SeaBankDB.onDataChange(function () {
        refreshInputUI();
    });
})();
