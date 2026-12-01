(function () {
    function applyAmount(rawVal) {
        const formatted = SeaBankUtils.formatRupiah(rawVal, false);
        const nominalHeader = document.getElementById("nominalHeader");
        const nominalRow = document.getElementById("nominalRow");
        if (nominalHeader) {
            nominalHeader.textContent = formatted || "10.000";
        }
        if (nominalRow) {
            nominalRow.textContent = "Rp " + (formatted || "10.000");
        }
    }

    function refreshReceiptUI() {
        try {
            const user = SeaBankDB.getUser();
            const senderNameEl = document.getElementById("senderNameDisplay");
            const senderAccEl = document.getElementById("senderAccountDisplay");
            if (senderNameEl && user.name) {
                senderNameEl.textContent = user.name;
            }
            if (senderAccEl && user.accountNo) {
                const clean = user.cleanAccountNo || user.accountNo.replace(/\s+/g, "");
                senderAccEl.textContent = "SeaBank: ********" + (clean.slice(-4) || "0345");
            }
        } catch (e) { }

        const urlParams = SeaBankUtils.getQueryParams();
        const paramTxId = urlParams.get("txid");
        const paramAmount = urlParams.get("amount");
        const paramTime = urlParams.get("time");

        let targetTx = null;
        try {
            if (paramTxId) {
                const allTx = SeaBankDB.getTransactions();
                targetTx = allTx.find(function (t) {
                    return t.id === paramTxId || t.txId === paramTxId;
                });
            }
            if (!targetTx) {
                targetTx = SeaBankDB.getLastTransaction();
            }
        } catch (e) { }

        if (targetTx) {
            const amt = paramAmount && parseInt(paramAmount, 10) > 0 ? paramAmount : (targetTx.amount || 10000);
            applyAmount(amt);

            const txIdEl = document.getElementById("txIdRow");
            if (txIdEl) {
                txIdEl.textContent = paramTxId || targetTx.txId || SeaBankUtils.generateTxId();
            }

            const txTimeEl = document.getElementById("txTimeRow");
            if (txTimeEl) {
                txTimeEl.textContent = paramTime || targetTx.time || targetTx.date || SeaBankUtils.formatDateTime();
            }

            const recNameEl = document.getElementById("recipientNameDisplay");
            if (recNameEl && targetTx.recipientName) {
                recNameEl.textContent = targetTx.recipientName;
            }

            const isWarkop = ((targetTx.recipientName || "") + " " + (targetTx.title || "")).toUpperCase().includes("WARKOP");

            const recCityEl = document.getElementById("recipientCityDisplay");
            if (recCityEl) {
                recCityEl.textContent = isWarkop ? "SIDOARJO" : (targetTx.recipientCity || "SIDOARJO");
            }

            const acquirerEl = document.getElementById("acquirerNameDisplay");
            if (acquirerEl) {
                acquirerEl.textContent = isWarkop ? "BANK BRI" : (targetTx.acquirer || "BANK BRI");
            }

            const refNoEl = document.getElementById("refNoRow");
            if (refNoEl) {
                refNoEl.textContent = isWarkop ? "00F8001VT1J7" : (targetTx.refNo || "00F8001VT1J7");
            }

            const terminalIdEl = document.getElementById("terminalIdRow");
            if (terminalIdEl) {
                terminalIdEl.textContent = isWarkop ? "A01" : (targetTx.terminalId || "A01");
            }

            const methodEl = document.getElementById("methodRow");
            if (methodEl) {
                methodEl.textContent = isWarkop ? "QRIS" : (targetTx.method || "QRIS");
            }
        } else {
            if (paramAmount && parseInt(paramAmount, 10) > 0) {
                applyAmount(paramAmount);
            } else {
                const stored = localStorage.getItem("transfer_nominal");
                applyAmount(stored || "10000");
            }

            const txIdEl = document.getElementById("txIdRow");
            if (txIdEl) {
                txIdEl.textContent = paramTxId || localStorage.getItem("transfer_tx_id") || SeaBankUtils.generateTxId();
            }

            const txTimeEl = document.getElementById("txTimeRow");
            if (txTimeEl) {
                txTimeEl.textContent = paramTime || localStorage.getItem("transfer_time_locked") || SeaBankUtils.formatDateTime();
            }
        }

        try {
            if (targetTx && targetTx.recipientName) {
                const isWarkop = ((targetTx.recipientName || "") + " " + (targetTx.title || "")).toUpperCase().includes("WARKOP");
                const recName = isWarkop ? "WARKOP SAE GEDANGAN" : targetTx.recipientName;
                const bankName = isWarkop ? "BANK BRI" : (targetTx.acquirer || "BANK BRI");
                const refNo = isWarkop ? "00F8001VT1J7" : (targetTx.refNo || targetTx.recipientAccount || "00F8001VT1J7");
                const city = isWarkop ? "SIDOARJO" : (targetTx.recipientCity || "SIDOARJO");
                const list = SeaBankDB.getRecentTransfers();
                const found = list.some(function (r) {
                    return (r.name || "").trim().toUpperCase() === recName.trim().toUpperCase();
                });
                if (!found) {
                    SeaBankDB.addRecentTransfer({
                        name: recName,
                        bank: bankName,
                        accountNo: refNo,
                        city: city,
                        iconType: isWarkop ? "merchant" : (bankName.toLowerCase().includes("sea") ? "seabank" : "user")
                    });
                }
            }
        } catch (e) { }
    }

    document.addEventListener("DOMContentLoaded", function () {
        refreshReceiptUI();

        const headerLogo = document.getElementById("headerLogo");
        if (headerLogo) {
            headerLogo.addEventListener("click", function () {
                window.location.href = "index.html";
            });
        }

        const amountHeader = document.getElementById("amountHeader");
        if (amountHeader) {
            amountHeader.addEventListener("click", function () {
                window.location.href = "transfer.html";
            });
        }

        SeaBankUtils.registerServiceWorker('./sw.js');
    });

    SeaBankDB.onDataChange(function () {
        refreshReceiptUI();
    });

    window.addEventListener("storage", function (e) {
        if (e.key === "transfer_nominal" && e.newValue) {
            applyAmount(e.newValue);
        }
        if (e.key === "transfer_time_locked" && e.newValue) {
            const txTimeEl = document.getElementById("txTimeRow");
            if (txTimeEl) txTimeEl.textContent = e.newValue;
        }
        if (e.key === "transfer_tx_id" && e.newValue) {
            const txIdEl = document.getElementById("txIdRow");
            if (txIdEl) txIdEl.textContent = e.newValue;
        }
    });

    try {
        if (typeof BroadcastChannel !== "undefined") {
            const bc = new BroadcastChannel("transfer_sync");
            bc.onmessage = function (ev) {
                if (ev.data) {
                    if (ev.data.amount) applyAmount(ev.data.amount);
                    if (ev.data.time) {
                        const txTimeEl = document.getElementById("txTimeRow");
                        if (txTimeEl) txTimeEl.textContent = ev.data.time;
                    }
                    if (ev.data.txId) {
                        const txIdEl = document.getElementById("txIdRow");
                        if (txIdEl) txIdEl.textContent = ev.data.txId;
                    }
                }
            };
        }
    } catch (e) { }
})();
