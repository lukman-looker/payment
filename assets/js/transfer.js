(function () {
    let rawAmount = "";
    const display = document.getElementById("amountDisplay");
    let bc = null;

    try {
        if (typeof BroadcastChannel !== "undefined") {
            bc = new BroadcastChannel("transfer_sync");
        }
    } catch (e) { }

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
        if (digit === '0' || digit === '000') {
            if (!rawAmount || rawAmount === '0') {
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
        const amountToSubmit = (rawAmount && parseInt(rawAmount, 10) > 0) ? rawAmount : "10000";
        const now = new Date();
        const lockedTime = SeaBankUtils.formatDateTime(now);
        const lockedTxId = SeaBankUtils.generateTxId(now);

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

        const nameEl = document.getElementById("recipientName");
        const cityEl = document.getElementById("recipientCity");
        const acquirerEl = document.getElementById("acquirerName");
        const accEl = document.getElementById("acquirerNumber");

        let recipientName = (nameEl ? nameEl.textContent : "WARKOP SAE GEDANGAN").trim();
        let recipientSub = (cityEl ? cityEl.textContent : "SIDOARJO").trim();
        let acquirerName = (acquirerEl ? acquirerEl.textContent : "BANK BRI").trim();
        let acquirerAcc = (accEl ? accEl.textContent : "00F8001VT1J7").trim();

        if (recipientName.toUpperCase().includes("WARKOP")) {
            recipientSub = "SIDOARJO";
            acquirerName = "BANK BRI";
            acquirerAcc = "00F8001VT1J7";
        }

        const parsedAmount = parseInt(amountToSubmit, 10);
        try {
            SeaBankDB.addTransaction({
                title: recipientName,
                desc: "Pembayaran QRIS",
                amount: parsedAmount,
                type: "out",
                category: "qris",
                method: "QRIS",
                date: lockedTime,
                timestamp: now.getTime(),
                txId: lockedTxId,
                recipientName: recipientName,
                recipientCity: recipientSub,
                recipientAccount: acquirerAcc,
                acquirer: acquirerName,
                terminalId: "A01",
                refNo: "00F8001VT1J7"
            });

            SeaBankDB.addRecentTransfer({
                name: recipientName,
                bank: acquirerName,
                accountNo: acquirerAcc,
                city: recipientSub,
                iconType: recipientName.toUpperCase().includes("WARKOP") ? "merchant" : (acquirerName.toLowerCase().includes("sea") ? "seabank" : "user")
            });
        } catch (e) { }

        window.location.href = "receipt.html?amount=" + encodeURIComponent(amountToSubmit) + "&time=" + encodeURIComponent(lockedTime) + "&txid=" + encodeURIComponent(lockedTxId);
    }

    function refreshInputUI() {
        const urlParams = SeaBankUtils.getQueryParams();
        const param = urlParams.get("amount");
        if (param && parseInt(param, 10) > 0) {
            rawAmount = param;
        } else if (!rawAmount) {
            const stored = localStorage.getItem("transfer_nominal");
            if (stored && parseInt(stored, 10) > 0) {
                rawAmount = stored;
            }
        }

        const nameEl = document.getElementById("recipientName");
        const cityEl = document.getElementById("recipientCity");
        const acquirerEl = document.getElementById("acquirerName");
        const accEl = document.getElementById("acquirerNumber");

        if (urlParams.has("name")) {
            const paramName = urlParams.get("name").toUpperCase();
            if (nameEl) nameEl.textContent = paramName;
            if (paramName.includes("WARKOP")) {
                if (cityEl && !urlParams.has("city")) cityEl.textContent = "SIDOARJO";
                if (acquirerEl && !urlParams.has("bank")) acquirerEl.textContent = "BANK BRI";
                if (accEl && !urlParams.has("acc")) accEl.textContent = "00F8001VT1J7";
            }
        }
        if (urlParams.has("acc") && accEl) {
            accEl.textContent = urlParams.get("acc");
        }
        if (urlParams.has("bank") && acquirerEl) {
            acquirerEl.textContent = urlParams.get("bank");
        }
        if (urlParams.has("city") && cityEl) {
            cityEl.textContent = urlParams.get("city").toUpperCase();
        }

        try {
            const lastTx = SeaBankDB.getLastTransaction();
            const recents = SeaBankDB.getRecentTransfers();
            if (!urlParams.has("name")) {
                if (lastTx && lastTx.recipientName) {
                    const isWarkop = (lastTx.recipientName || "").toUpperCase().includes("WARKOP");
                    if (nameEl) nameEl.textContent = lastTx.recipientName.toUpperCase();
                    if (cityEl) cityEl.textContent = isWarkop ? "SIDOARJO" : (lastTx.recipientCity ? lastTx.recipientCity.toUpperCase() : "SIDOARJO");
                    if (acquirerEl) acquirerEl.textContent = isWarkop ? "BANK BRI" : (lastTx.acquirer || "BANK BRI");
                    if (accEl) accEl.textContent = isWarkop ? "00F8001VT1J7" : (lastTx.refNo || lastTx.recipientAccount || "00F8001VT1J7");
                } else if (recents.length > 0) {
                    const isWarkop = (recents[0].name || "").toUpperCase().includes("WARKOP");
                    if (nameEl) nameEl.textContent = recents[0].name.toUpperCase();
                    if (cityEl) cityEl.textContent = isWarkop ? "SIDOARJO" : (recents[0].city ? recents[0].city.toUpperCase() : "SIDOARJO");
                    if (accEl && recents[0].accountNo) accEl.textContent = recents[0].accountNo;
                    if (acquirerEl) acquirerEl.textContent = isWarkop ? "BANK BRI" : (recents[0].bank || "BANK BRI");
                }
            }
        } catch (e) { }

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

        SeaBankUtils.registerServiceWorker('./sw.js');
    });

    SeaBankDB.onDataChange(function () {
        refreshInputUI();
    });
})();
