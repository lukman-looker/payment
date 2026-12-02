(function () {
    let isProofMode = false;
    let receiptMode = "details";
    let currentTx = null;
    const DISPLAYED_TRANSFER_FEE = 2500;

    const USER_ICON_HTML = `<svg width="22" height="22" viewBox="0 0 24 24" class="flex-shrink-0"><use href="#user-avatar-icon"/></svg>`;
    const MERCHANT_ICON_HTML = `<div class="avatar-circle-sm"><svg width="13" height="13" viewBox="0 0 24 24" fill="#FFFFFF"><path d="M4 21V5a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v4h5a1 1 0 0 1 1 1v11h-6v-4h-3v4H4zm3-13v2h2V8H7zm0 4v2h2v-2H7zm0 4v2h2v-2H7zm4-8v2h2V8h-2zm0 4v2h2v-2h-2zm5 0v2h2v-2h-2zm0 4v2h2v-2h-2z"/></svg></div>`;
    const SEABANK_MINI_HTML = `<svg width="14" height="15" viewBox="0 0 74 81" class="flex-shrink-0"><use href="#seabank-icon"/></svg>`;

    function setHidden(el, hidden) {
        if (!el) return;
        if (hidden) {
            el.classList.add("is-hidden");
        } else {
            el.classList.remove("is-hidden");
        }
    }

    function detectReceiptType(tx) {
        if (!tx) return "qris";
        const cat = String(tx.category || "").toLowerCase();
        const method = String(tx.method || "").toLowerCase();
        const desc = String(tx.desc || "").toLowerCase();
        const bank = String(tx.acquirerShort || tx.acquirer || "").toLowerCase();

        if (cat === "qris" || method === "qris" || desc.includes("qris")) return "qris";
        if (cat === "shopeepay" || method.includes("instan") || desc.includes("shopee") || bank.includes("shopee")) return "shopeepay";
        if (cat === "seabank" || method.includes("seabank transfer") || bank === "seabank") return "seabank";
        if (cat === "pinjaman") return "seabank";
        return "other";
    }

    function applyAmount(rawVal) {
        const formatted = SeaBankUtils.formatRupiah(rawVal, false);
        const nominalHeader = document.getElementById("nominalHeader");
        const nominalRow = document.getElementById("nominalRow");
        const totalAmountRow = document.getElementById("totalAmountRow");
        const amountText = "Rp " + (formatted || "0");
        if (nominalHeader) {
            nominalHeader.textContent = formatted || "0";
        }
        if (nominalRow) {
            nominalRow.textContent = amountText;
        }
        if (totalAmountRow) {
            totalAmountRow.textContent = amountText;
        }
    }

    function updateViewMode() {
        const isResultMode = receiptMode === "result" && !isProofMode;
        const receiptScreen = document.querySelector(".receipt-screen");
        const appBar = document.getElementById("receiptAppBar");
        const resultHeader = document.getElementById("resultHeader");
        const resultStatus = document.getElementById("resultStatus");
        const resultActions = document.getElementById("resultActions");
        const proofHeader = document.getElementById("proofHeader");
        const footerNote = document.getElementById("footerProofNote");
        const helpLink = document.querySelector(".help-link");
        const btnCopyTx = document.getElementById("btnCopyTxId");
        const btnCopyRef = document.getElementById("btnCopyRefNo");
        const senderAccEl = document.getElementById("senderAccountDisplay");
        const chevron = document.getElementById("recipientChevron");
        const rowFee = document.getElementById("rowFee");
        const rowTotal = document.getElementById("rowTotal");

        if (receiptScreen) receiptScreen.classList.toggle("is-result-mode", isResultMode);
        setHidden(appBar, isProofMode || isResultMode);
        setHidden(resultHeader, !isResultMode);
        setHidden(resultStatus, !isResultMode);
        setHidden(resultActions, !isResultMode);
        setHidden(proofHeader, !isProofMode);
        setHidden(footerNote, !isProofMode);
        setHidden(helpLink, isProofMode || isResultMode);
        setHidden(btnCopyTx, isProofMode || isResultMode);
        setHidden(btnCopyRef, isProofMode || isResultMode);
        setHidden(rowFee, receiptMode !== "result");
        setHidden(rowTotal, receiptMode !== "result");

        if (isProofMode && chevron) {
            setHidden(chevron, true);
        }

        try {
            const user = SeaBankDB.getUser();
            const cleanAcc = user.cleanAccountNo
                || (user.accountNo || "").replace(/\s+/g, "")
                || (currentTx && currentTx.senderAccount ? String(currentTx.senderAccount).replace(/\s+/g, "") : "");
            if (senderAccEl) {
                if (cleanAcc) {
                    senderAccEl.textContent = isProofMode
                        ? ("SeaBank: ********" + cleanAcc.slice(-4))
                        : ("SeaBank: " + cleanAcc);
                } else {
                    senderAccEl.textContent = "SeaBank: -";
                }
            }
        } catch (e) { }
    }

    function resolveValidTxId(tx, paramTxId) {
        if (tx && SeaBankUtils.isValidTxId(tx.txId)) {
            return String(tx.txId).trim();
        }
        if (tx && SeaBankUtils.isValidTxId(tx.id)) {
            return String(tx.id).trim();
        }
        if (SeaBankUtils.isValidTxId(paramTxId)) {
            return String(paramTxId).trim();
        }
        if (!tx) {
            return "-";
        }
        const dateRef = tx.timestamp ? new Date(tx.timestamp) : new Date();
        const kind = detectReceiptType(tx) === "shopeepay" ? "shopeepay" : "standard";
        return SeaBankUtils.generateTxId(dateRef, kind);
    }

    function refreshReceiptUI() {
        const urlParams = SeaBankUtils.getQueryParams();
        const paramTxId = urlParams.get("txid");
        const paramAmount = urlParams.get("amount");
        const paramTime = urlParams.get("time");

        let targetTx = null;
        try {
            if (paramTxId) {
                const allTx = SeaBankDB.getTransactions();
                targetTx = allTx.find(function (t) {
                    return t.txId === paramTxId || t.id === paramTxId;
                });
            }
            if (!targetTx) {
                targetTx = SeaBankDB.getLastTransaction();
            }
        } catch (e) { }

        currentTx = targetTx;

        try {
            const user = SeaBankDB.getUser();
            const senderNameEl = document.getElementById("senderNameDisplay");
            if (senderNameEl) {
                senderNameEl.textContent = user.name || (targetTx && targetTx.senderName) || "-";
            }
        } catch (e) { }

        const rType = detectReceiptType(targetTx);
        const amt = paramAmount && parseInt(paramAmount, 10) > 0
            ? paramAmount
            : (targetTx && targetTx.amount ? targetTx.amount : "0");
        applyAmount(amt);
        const feeOriginal = document.getElementById("feeOriginal");
        if (feeOriginal) {
            feeOriginal.textContent = "Rp " + SeaBankUtils.formatRupiah(DISPLAYED_TRANSFER_FEE, false);
        }

        const resolvedTxId = resolveValidTxId(targetTx, paramTxId);
        const txIdEl = document.getElementById("txIdRow");
        if (txIdEl) {
            txIdEl.textContent = resolvedTxId;
        }

        const txTimeEl = document.getElementById("txTimeRow");
        if (txTimeEl) {
            txTimeEl.textContent = paramTime
                || (targetTx && (targetTx.time || targetTx.date))
                || "-";
        }

        const recIconWrap = document.getElementById("recipientIconWrap");
        const recNameEl = document.getElementById("recipientNameDisplay");
        const recChevron = document.getElementById("recipientChevron");
        const recSubWrap = document.getElementById("recipientSubWrap");

        const rowAcquirer = document.getElementById("rowAcquirer");
        const rowPayMethod = document.getElementById("rowPayMethod");
        const amountRowLabel = document.getElementById("amountRowLabel");
        const rowRefNo = document.getElementById("rowRefNo");
        const refNoLabel = document.getElementById("refNoLabel");
        const refNoEl = document.getElementById("refNoRow");
        const rowTerminalId = document.getElementById("rowTerminalId");
        const terminalIdEl = document.getElementById("terminalIdRow");
        const rowMethod = document.getElementById("rowMethod");
        const methodEl = document.getElementById("methodRow");
        const rowProduct = document.getElementById("rowProduct");
        const productEl = document.getElementById("productRow");
        const acquirerEl = document.getElementById("acquirerNameDisplay");
        const noteCard = document.getElementById("noteCard");
        const noteText = document.getElementById("noteText");

        const recName = (targetTx && (targetTx.recipientName || targetTx.title)) || "-";
        const recCity = (targetTx && targetTx.recipientCity) || "";
        const recAcc = (targetTx && targetTx.recipientAccount) || "";
        const acquirerFull = (targetTx && (targetTx.acquirer || targetTx.acquirerShort)) || "-";
        const acquirerShort = (targetTx && (targetTx.acquirerShort || targetTx.acquirer)) || "";

        if (rType === "qris") {
            if (recIconWrap) recIconWrap.innerHTML = MERCHANT_ICON_HTML;
            if (recNameEl) recNameEl.textContent = recName;
            setHidden(recChevron, true);
            if (recSubWrap) {
                recSubWrap.innerHTML = recCity ? `<span id="recipientCityDisplay">${recCity.toUpperCase()}</span>` : "";
            }

            if (acquirerEl) acquirerEl.textContent = acquirerFull;
            if (amountRowLabel) amountRowLabel.textContent = "Jumlah";
            if (refNoLabel) refNoLabel.textContent = "No. Referensi";
            if (refNoEl) refNoEl.textContent = (targetTx && targetTx.refNo) || "-";
            if (terminalIdEl) terminalIdEl.textContent = (targetTx && targetTx.terminalId) || "-";
            if (methodEl) methodEl.textContent = (targetTx && targetTx.method) || "QRIS";

            setHidden(rowAcquirer, false);
            setHidden(rowPayMethod, false);
            setHidden(rowRefNo, false);
            setHidden(rowTerminalId, false);
            setHidden(rowMethod, false);
            setHidden(rowProduct, true);
        } else if (rType === "seabank") {
            if (recIconWrap) recIconWrap.innerHTML = USER_ICON_HTML;
            if (recNameEl) recNameEl.textContent = recName;
            setHidden(recChevron, isProofMode);
            if (recSubWrap) {
                const subAcc = recAcc || (targetTx && targetTx.acquirerPan) || "";
                recSubWrap.innerHTML = subAcc
                    ? `${SEABANK_MINI_HTML}<span>SeaBank: ${subAcc}</span>`
                    : `<span>${(targetTx && targetTx.desc) || "Transfer SeaBank"}</span>`;
            }

            if (amountRowLabel) amountRowLabel.textContent = "Jumlah Transfer";

            setHidden(rowAcquirer, true);
            setHidden(rowPayMethod, true);
            setHidden(rowRefNo, true);
            setHidden(rowTerminalId, true);
            setHidden(rowMethod, true);
            setHidden(rowProduct, true);
        } else if (rType === "shopeepay") {
            if (recIconWrap) recIconWrap.innerHTML = SeaBankUtils.renderEntityIcon({ iconType: "shopeepay" }, "sm");
            if (recNameEl) recNameEl.textContent = "ShopeePay";
            setHidden(recChevron, true);
            if (recSubWrap) {
                const subLabel = recAcc && /^\d+$/.test(recAcc)
                    ? ("ShopeePay: " + recAcc)
                    : ("Username: " + (recAcc || recName));
                recSubWrap.innerHTML = `<span>${subLabel}</span>`;
            }

            if (amountRowLabel) amountRowLabel.textContent = "Jumlah Transfer";
            if (refNoLabel) refNoLabel.textContent = "No. referensi";
            if (refNoEl) refNoEl.textContent = (targetTx && targetTx.refNo) || "-";
            if (methodEl) methodEl.textContent = (targetTx && targetTx.method) || "SeaBank Bayar Instan";
            const productVal = targetTx && targetTx.product ? String(targetTx.product).trim() : "";
            if (productEl) productEl.textContent = productVal || "-";

            setHidden(rowAcquirer, true);
            setHidden(rowPayMethod, true);
            setHidden(rowRefNo, false);
            setHidden(rowTerminalId, true);
            setHidden(rowMethod, false);
            setHidden(rowProduct, !productVal);
        } else {
            if (recIconWrap) recIconWrap.innerHTML = SeaBankUtils.renderEntityIcon(targetTx || { iconType: "user" }, "sm");
            if (recNameEl) recNameEl.textContent = recName;
            setHidden(recChevron, true);
            if (recSubWrap) {
                recSubWrap.innerHTML = (acquirerShort || recAcc)
                    ? `<span>${acquirerShort}${acquirerShort && recAcc ? ": " : ""}${recAcc}</span>`
                    : "";
            }

            if (amountRowLabel) amountRowLabel.textContent = "Jumlah Transfer";
            if (refNoLabel) refNoLabel.textContent = "No. Referensi";
            if (refNoEl) refNoEl.textContent = (targetTx && targetTx.refNo) || "-";
            if (methodEl) methodEl.textContent = (targetTx && targetTx.method) || "BI-FAST";

            setHidden(rowAcquirer, true);
            setHidden(rowPayMethod, true);
            setHidden(rowRefNo, false);
            setHidden(rowTerminalId, true);
            setHidden(rowMethod, false);
            setHidden(rowProduct, true);
        }

        const noteVal = targetTx && targetTx.note ? String(targetTx.note).trim() : "";
        if (noteVal) {
            if (noteText) noteText.textContent = noteVal;
            setHidden(noteCard, false);
        } else {
            setHidden(noteCard, true);
        }

        updateViewMode();
    }

    document.addEventListener("DOMContentLoaded", function () {
        const urlParams = SeaBankUtils.getQueryParams();
        const requestedView = (urlParams.get("view") || "").toLowerCase();
        receiptMode = requestedView === "result" ? "result" : "details";
        isProofMode = requestedView === "proof";

        refreshReceiptUI();

        const btnBack = document.getElementById("btnBackReceipt");
        if (btnBack) {
            btnBack.addEventListener("click", function () {
                window.location.href = "index.html";
            });
        }

        const showProof = function () {
            isProofMode = true;
            updateViewMode();
        };
        [document.getElementById("btnShareReceipt"), document.getElementById("btnResultShare")]
            .filter(Boolean)
            .forEach(function (button) {
                button.addEventListener("click", showProof);
            });

        const btnResultDone = document.getElementById("btnResultDone");
        if (btnResultDone) {
            btnResultDone.addEventListener("click", function () {
                window.location.href = "index.html";
            });
        }

        const headerLogo = document.getElementById("headerLogo");
        if (headerLogo) {
            headerLogo.addEventListener("click", function () {
                isProofMode = false;
                updateViewMode();
                refreshReceiptUI();
            });
        }

        const amountHeader = document.getElementById("amountHeader");
        if (amountHeader) {
            amountHeader.addEventListener("click", function () {
                if (receiptMode === "result" && !isProofMode) return;
                window.location.href = "transfer.html";
            });
        }

        const btnCopyTxId = document.getElementById("btnCopyTxId");
        if (btnCopyTxId) {
            btnCopyTxId.addEventListener("click", function () {
                const txIdEl = document.getElementById("txIdRow");
                if (txIdEl) {
                    SeaBankUtils.copyText(txIdEl.textContent, "No. Transaksi berhasil disalin");
                }
            });
        }

        const btnCopyRefNo = document.getElementById("btnCopyRefNo");
        if (btnCopyRefNo) {
            btnCopyRefNo.addEventListener("click", function () {
                const refNoEl = document.getElementById("refNoRow");
                if (refNoEl) {
                    SeaBankUtils.copyText(refNoEl.textContent, "No. Referensi berhasil disalin");
                }
            });
        }

        SeaBankUtils.registerServiceWorker("./sw.js");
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
        if (e.key === "transfer_tx_id" && e.newValue && SeaBankUtils.isValidTxId(e.newValue)) {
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
                    if (ev.data.txId && SeaBankUtils.isValidTxId(ev.data.txId)) {
                        const txIdEl = document.getElementById("txIdRow");
                        if (txIdEl) txIdEl.textContent = ev.data.txId;
                    }
                }
            };
        }
    } catch (e) { }
})();
