(function () {
    function renderContacts() {
        const list = SeaBankDB.getRecentTransfers();
        const container = document.getElementById("payTransferList");
        if (!container) return;

        if (list.length === 0) {
            container.innerHTML = '<div class="empty-state">Belum ada daftar transfer terakhir</div>';
            return;
        }

        container.innerHTML = list.map(function (item, idx) {
            const iconHtml = SeaBankUtils.renderEntityIcon(item, "md");
            const safeName = SeaBankUtils.escapeHtml(item.name || "-");
            const safeBank = SeaBankUtils.escapeHtml(item.bank || "Bank");
            const safeAcc = SeaBankUtils.escapeHtml(item.accountNo || "");
            const isSeaBank = item.iconType === "seabank" || (item.bank && item.bank.toLowerCase() === "seabank");
            const subHtml = isSeaBank
                ? `<svg width="14" height="15" viewBox="0 0 74 81" class="flex-shrink-0"><use href="#seabank-icon"/></svg><span>SeaBank: ${safeAcc}</span>`
                : `<span>${safeBank}: ${safeAcc}</span>`;
            const favClass = item.favorite ? " active" : "";

            return `
                <div class="pay-contact-item" data-index="${idx}">
                    <div class="pay-contact-left">
                        ${iconHtml}
                        <div class="pay-contact-info">
                            <div class="pay-contact-name">${safeName}</div>
                            <div class="pay-contact-sub">${subHtml}</div>
                        </div>
                    </div>
                    <button type="button" class="pay-fav-btn${favClass}" data-fav-index="${idx}" data-fav-id="${SeaBankUtils.escapeHtml(item.id || '')}" aria-label="Favorit">
                        <svg class="pay-fav-star" viewBox="0 0 24 24">
                            <polygon points="12 2.5 14.9 8.6 21.6 9.5 16.7 14.1 17.9 20.8 12 17.6 6.1 20.8 7.3 14.1 2.4 9.5 9.1 8.6 12 2.5"/>
                        </svg>
                    </button>
                </div>
            `;
        }).join("");

        container.querySelectorAll(".pay-contact-item").forEach(function (row) {
            row.addEventListener("click", function () {
                const idx = parseInt(row.getAttribute("data-index"), 10);
                const item = list[idx];
                if (item) {
                    window.location.href = SeaBankUtils.buildTransferUrlFromRecent(item);
                }
            });
        });

        container.querySelectorAll(".pay-fav-btn").forEach(function (btn) {
            btn.addEventListener("click", function (e) {
                e.stopPropagation();
                const idx = parseInt(btn.getAttribute("data-fav-index"), 10);
                const id = btn.getAttribute("data-fav-id");
                const isNowFav = SeaBankDB.toggleRecentFavorite(id, idx);
                SeaBankUtils.showToast(isNowFav ? "Ditambahkan ke Favorit" : "Dihapus dari Favorit");
            });
        });
    }

    document.addEventListener("DOMContentLoaded", function () {
        renderContacts();

        const btnNavQris = document.getElementById("btnNavQris");
        if (btnNavQris) {
            btnNavQris.addEventListener("click", function () {
                window.location.href = "qris.html";
            });
        }

        const btnNavSaya = document.getElementById("btnNavSaya");
        if (btnNavSaya) {
            btnNavSaya.addEventListener("click", function () {
                window.location.href = "index.html?open=saya";
            });
        }

        SeaBankUtils.registerServiceWorker("./sw.js");
    });

    SeaBankDB.onDataChange(function () {
        renderContacts();
    });
})();
