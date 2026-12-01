(function () {
    const PERIOD_OPTIONS = [
        { value: "30", label: "30 Hari Terakhir" },
        { value: "7", label: "7 Hari Terakhir" },
        { value: "90", label: "90 Hari Terakhir" },
        { value: "all", label: "Semua Waktu" }
    ];

    const TYPE_OPTIONS = [
        { value: "all", label: "Semua Transaksi" },
        { value: "out", label: "Uang Keluar" },
        { value: "in", label: "Uang Masuk" },
        { value: "qris", label: "Pembayaran QRIS" },
        { value: "transfer", label: "Transfer" }
    ];

    let selectedPeriod = "30";
    let selectedType = "all";
    let showInterest = false;
    let activeFilterMode = "";

    const filterOverlay = document.getElementById("filterModalOverlay");
    const filterModalTitle = document.getElementById("filterModalTitle");
    const filterOptionsList = document.getElementById("filterOptionsList");

    function closeFilterModal() {
        if (filterOverlay) {
            filterOverlay.classList.remove("active");
        }
    }

    function openFilterModal(mode) {
        activeFilterMode = mode;
        const options = mode === "period" ? PERIOD_OPTIONS : TYPE_OPTIONS;
        const currentVal = mode === "period" ? selectedPeriod : selectedType;
        if (filterModalTitle) {
            filterModalTitle.textContent = mode === "period" ? "Pilih Periode" : "Jenis Transaksi";
        }
        if (filterOptionsList) {
            filterOptionsList.innerHTML = options.map(function (opt) {
                const isActive = opt.value === currentVal;
                return `
                    <button type="button" class="filter-option-item${isActive ? ' active' : ''}" data-opt-value="${opt.value}">
                        <span>${opt.label}</span>
                        <span>${isActive ? '✓' : ''}</span>
                    </button>
                `;
            }).join("");

            filterOptionsList.querySelectorAll(".filter-option-item").forEach(function (btn) {
                btn.addEventListener("click", function () {
                    const val = btn.getAttribute("data-opt-value");
                    if (activeFilterMode === "period") {
                        selectedPeriod = val;
                        const found = PERIOD_OPTIONS.find(function (o) { return o.value === val; });
                        const lbl = document.getElementById("filterPeriodLabel");
                        if (lbl && found) lbl.textContent = found.label;
                    } else {
                        selectedType = val;
                        const found = TYPE_OPTIONS.find(function (o) { return o.value === val; });
                        const lbl = document.getElementById("filterTypeLabel");
                        if (lbl && found) lbl.textContent = found.label;
                    }
                    closeFilterModal();
                    renderHistory();
                });
            });
        }
        if (filterOverlay) {
            filterOverlay.classList.add("active");
        }
    }

    function filterTransactions(rawList) {
        const enriched = rawList.map(function (tx) {
            return { tx: tx, parsedDate: SeaBankUtils.parseTxDate(tx) };
        });

        enriched.sort(function (a, b) {
            return b.parsedDate.getTime() - a.parsedDate.getTime();
        });

        let anchorTime = Date.now();
        if (enriched.length > 0 && enriched[0].parsedDate.getTime() > anchorTime) {
            anchorTime = enriched[0].parsedDate.getTime();
        }

        const periodDays = selectedPeriod === "all" ? 0 : parseInt(selectedPeriod, 10);
        const cutoffTime = periodDays > 0 ? (anchorTime - (periodDays * 24 * 60 * 60 * 1000)) : 0;

        return enriched.filter(function (entry) {
            const tx = entry.tx;
            const cat = String(tx.category || "").toLowerCase();
            const method = String(tx.method || "").toLowerCase();

            if (!showInterest && (cat === "bunga" || cat === "pajak")) {
                return false;
            }

            if (cutoffTime > 0 && entry.parsedDate.getTime() > 0 && entry.parsedDate.getTime() < cutoffTime) {
                return false;
            }

            if (selectedType === "in" && tx.type !== "in") return false;
            if (selectedType === "out" && tx.type === "in") return false;
            if (selectedType === "qris" && cat !== "qris" && method !== "qris") return false;
            if (selectedType === "transfer" && (cat === "qris" || method === "qris" || cat === "pinjaman")) return false;

            return true;
        });
    }

    function renderHistory() {
        const container = document.getElementById("historyGroupList");
        if (!container) return;

        const filtered = filterTransactions(SeaBankDB.getTransactions());
        if (filtered.length === 0) {
            container.innerHTML = '<div class="empty-state">Tidak ada riwayat transaksi pada filter ini</div>';
            return;
        }

        const groups = [];
        const groupMap = {};

        filtered.forEach(function (entry) {
            const d = entry.parsedDate;
            const hasValidDate = d.getTime() > 0;
            const monthIdx = hasValidDate ? d.getMonth() : 0;
            const year = hasValidDate ? d.getFullYear() : "";
            const monthName = hasValidDate ? SeaBankUtils.MONTHS[monthIdx] : "Lainnya";
            const key = hasValidDate ? (year + "-" + String(monthIdx).padStart(2, "0")) : "other";

            if (!groupMap[key]) {
                groupMap[key] = {
                    key: key,
                    monthName: monthName,
                    year: year,
                    totalOut: 0,
                    totalIn: 0,
                    items: []
                };
                groups.push(groupMap[key]);
            }

            const amt = parseInt(entry.tx.amount, 10) || 0;
            if (entry.tx.type === "in") {
                groupMap[key].totalIn += amt;
            } else {
                groupMap[key].totalOut += amt;
            }
            groupMap[key].items.push(entry.tx);
        });

        container.innerHTML = groups.map(function (grp) {
            const outFmt = grp.totalOut.toLocaleString("id-ID");
            const inFmt = grp.totalIn.toLocaleString("id-ID");

            const itemsHtml = grp.items.map(function (tx) {
                const iconHtml = SeaBankUtils.renderEntityIcon(tx, "md");
                const isPos = tx.type === "in";
                const resolvedId = tx.txId || tx.id || "";
                const safeTitle = SeaBankUtils.escapeHtml(tx.title || tx.recipientName || "Transaksi");
                const safeDesc = SeaBankUtils.escapeHtml(tx.desc || "Transfer");
                const safeDate = SeaBankUtils.escapeHtml(tx.date || "");

                return `
                    <div class="history-tx-item" data-tx-id="${encodeURIComponent(resolvedId)}">
                        <div class="history-tx-left">
                            ${iconHtml}
                            <div class="history-tx-info">
                                <div class="history-tx-title">${safeTitle}</div>
                                <div class="history-tx-desc">${safeDesc}</div>
                                <div class="history-tx-date">${safeDate}</div>
                            </div>
                        </div>
                        <div class="history-tx-amount${isPos ? ' positive' : ''}">
                            ${SeaBankUtils.renderAmountHtml(tx.amount, tx.type)}
                        </div>
                    </div>
                `;
            }).join("");

            return `
                <section class="history-month-group">
                    <div class="history-month-header">
                        <div class="history-month-label">
                            <span class="history-month-name">${SeaBankUtils.escapeHtml(grp.monthName)}</span>
                            <span class="history-month-year">${SeaBankUtils.escapeHtml(grp.year)}</span>
                        </div>
                        <div class="history-month-totals">
                            <div>Saldo keluar: Rp ${outFmt}</div>
                            <div>Saldo masuk: Rp ${inFmt}</div>
                        </div>
                    </div>
                    <div class="history-month-items">${itemsHtml}</div>
                </section>
            `;
        }).join("");

        container.querySelectorAll(".history-tx-item").forEach(function (item) {
            item.addEventListener("click", function () {
                const txId = item.getAttribute("data-tx-id");
                window.location.href = txId ? ("receipt.html?txid=" + txId) : "receipt.html";
            });
        });
    }

    document.addEventListener("DOMContentLoaded", function () {
        renderHistory();

        const btnBack = document.getElementById("btnBackHistory");
        if (btnBack) {
            btnBack.addEventListener("click", function () {
                window.location.href = "index.html";
            });
        }

        const btnStatement = document.getElementById("btnStatement");
        if (btnStatement) {
            btnStatement.addEventListener("click", function () {
                SeaBankUtils.showToast("e-Statement siap diunduh");
            });
        }

        const btnPeriod = document.getElementById("btnFilterPeriod");
        if (btnPeriod) {
            btnPeriod.addEventListener("click", function () {
                openFilterModal("period");
            });
        }

        const btnType = document.getElementById("btnFilterType");
        if (btnType) {
            btnType.addEventListener("click", function () {
                openFilterModal("type");
            });
        }

        const btnCloseModal = document.getElementById("btnCloseFilterModal");
        if (btnCloseModal) {
            btnCloseModal.addEventListener("click", closeFilterModal);
        }

        if (filterOverlay) {
            filterOverlay.addEventListener("click", function (e) {
                if (e.target === filterOverlay) closeFilterModal();
            });
        }

        const chkInterest = document.getElementById("chkShowInterest");
        if (chkInterest) {
            chkInterest.addEventListener("change", function () {
                showInterest = chkInterest.checked;
                renderHistory();
            });
        }

        SeaBankUtils.registerServiceWorker("./sw.js");
    });

    SeaBankDB.onDataChange(function () {
        renderHistory();
    });
})();
