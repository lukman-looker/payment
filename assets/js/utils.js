const SeaBankUtils = (function () {
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  function formatRupiah(val, withPrefix) {
    const num = parseInt(val, 10);
    if (isNaN(num)) return withPrefix ? "Rp 0" : "0";
    const formatted = num.toLocaleString("id-ID");
    return withPrefix ? "Rp " + formatted : formatted;
  }

  function formatDateTime(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const day = String(d.getDate()).padStart(2, '0');
    const month = MONTHS[d.getMonth()];
    const year = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return day + ' ' + month + ' ' + year + ', ' + hh + ':' + mm;
  }

  function generateTxId(dateObj, kind) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const secOfDay = (d.getHours() * 3600) + (d.getMinutes() * 60) + d.getSeconds();
    const seqBase = (d.getDate() * 510000000) + (secOfDay * 5600) + (d.getMilliseconds() * 5) + Math.floor(Math.random() * 9999);
    const seq11 = String(seqBase).padStart(11, '0').slice(-11);
    const suffix = (kind === "shopeepay" || kind === "instant") ? "99" : "47";
    return `${year}${month}${day}4350${seq11}${suffix}`;
  }

  function generateRefNo(kind) {
    if (kind === "shopeepay" || kind === "numeric" || kind === "bifast") {
      let digits = "565";
      for (let i = 0; i < 16; i++) {
        digits += String(Math.floor(Math.random() * 10));
      }
      return digits;
    }
    const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    const midDigit = String(Math.floor(Math.random() * 10));
    let tail = "";
    for (let i = 0; i < 5; i++) {
      tail += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return "00F" + midDigit + "001" + tail;
  }

  function isValidTxId(val) {
    return /^\d{20,30}$/.test(String(val || "").trim());
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function detectEntityKind(opts) {
    const o = opts || {};
    const cat = String(o.category || "").toLowerCase();
    const iconType = String(o.iconType || "").toLowerCase();
    const bank = String(o.bank || o.acquirerShort || o.acquirer || "").toLowerCase();
    const method = String(o.method || "").toLowerCase();
    const title = String(o.title || o.name || "").toLowerCase();
    const desc = String(o.desc || "").toLowerCase();

    if (cat === "pinjaman" || title.includes("pinjam") || desc.includes("pinjam")) return "pinjaman";
    if (cat === "shopeepay" || iconType === "shopee" || iconType === "shopeepay" || bank.includes("shopee") || title.includes("shopee") || desc.includes("shopee")) return "shopeepay";
    if (iconType === "gopay" || (bank.includes("gopay") && cat !== "qris" && iconType !== "merchant") || (title.startsWith("gopay") && cat !== "qris")) return "gopay";
    if (iconType === "dana" || (bank === "dana" && cat !== "qris" && iconType !== "merchant")) return "dana";
    if (iconType === "va" || cat === "va" || desc.includes("virtual account")) return "va";
    if (cat === "qris" || iconType === "merchant" || method === "qris" || desc.includes("qris") || desc === "pembayaran") return "merchant";
    return "user";
  }

  function renderEntityIcon(opts, size) {
    const kind = detectEntityKind(opts);
    const isSmall = size === "sm";
    const sizeCls = isSmall ? " is-sm" : "";
    const iconPx = isSmall ? 14 : 22;

    if (kind === "shopeepay") {
      return `<div class="entity-icon-circle entity-icon-shopee${sizeCls}"><svg width="${iconPx}" height="${iconPx}" viewBox="0 0 24 24" fill="none"><path d="M5.5 9.2L15.2 6.2C16.2 5.9 17.2 6.6 17.2 7.6V9H5.5Z" fill="#ffffff" opacity="0.9"/><rect x="4" y="8.6" width="16" height="11.2" rx="2.4" fill="#ffffff"/><path d="M16.4 13.2H20.4V15.4H16.4C15.8 15.4 15.3 14.9 15.3 14.3C15.3 13.7 15.8 13.2 16.4 13.2Z" fill="#ee4d2d"/><circle cx="16.6" cy="14.3" r="0.7" fill="#ffffff"/><text x="10.4" y="17.2" text-anchor="middle" fill="#ee4d2d" font-size="8.8" font-weight="800" font-family="Arial, sans-serif">S</text></svg></div>`;
    }

    if (kind === "gopay") {
      return `<div class="entity-icon-circle entity-icon-gopay${sizeCls}"><svg width="${iconPx}" height="${iconPx}" viewBox="0 0 24 24" fill="none"><path d="M4.5 7.5C4.5 6.4 5.4 5.5 6.5 5.5H17C17.8 5.5 18.5 6.2 18.5 7V8.2H6.5C5.9 8.2 5.5 8.6 5.5 9.1C5.5 9.6 5.9 10 6.5 10H19C19.8 10 20.5 10.7 20.5 11.5V17.5C20.5 18.6 19.6 19.5 18.5 19.5H6.5C5.4 19.5 4.5 18.6 4.5 17.5V7.5Z" fill="#ffffff"/><circle cx="17.2" cy="14.8" r="1.4" fill="#45a7d8"/></svg></div>`;
    }

    if (kind === "dana") {
      return `<div class="entity-icon-circle entity-icon-dana${sizeCls}"><svg width="${iconPx}" height="${iconPx}" viewBox="0 0 24 24" fill="none"><path d="M4.5 10.3C7.2 8.9 9.8 9.2 12.2 10.3C14.6 11.4 17 11.5 19.5 10.1V14.7C17 16.1 14.6 16 12.2 14.9C9.8 13.8 7.2 13.5 4.5 14.9V10.3Z" fill="#ffffff"/></svg></div>`;
    }

    if (kind === "va") {
      return `<div class="entity-icon-circle entity-icon-orange${sizeCls}"><svg width="${iconPx}" height="${iconPx}" viewBox="0 0 24 24" fill="none"><rect x="4" y="6.5" width="16" height="12" rx="2.2" fill="#ffffff"/><rect x="4" y="6.5" width="16" height="2.6" rx="1" fill="#ffd9bf"/><text x="12" y="15.8" text-anchor="middle" fill="#ea5f00" font-size="7.2" font-weight="800" font-family="Arial, sans-serif">VA</text></svg></div>`;
    }

    if (kind === "pinjaman") {
      return `<div class="entity-icon-circle entity-icon-orange${sizeCls}"><svg width="${iconPx}" height="${iconPx}" viewBox="0 0 24 24" fill="none"><circle cx="14.2" cy="8.2" r="4.6" stroke="#ffffff" stroke-width="1.6"/><line x1="12.2" y1="8.2" x2="16.2" y2="8.2" stroke="#ffffff" stroke-width="1.6" stroke-linecap="round"/><path d="M4.5 15.2C4.5 14.5 5.1 14 5.8 14H10.8C11.7 14 12.4 14.6 12.4 15.4C12.4 16 11.9 16.5 11.2 16.5H9.2C8.8 16.5 8.5 16.8 8.5 17.1C8.5 17.5 8.8 17.7 9.2 17.7H14C14.6 17.7 15.2 17.4 15.6 17L17.9 14.3C18.4 13.8 19.2 13.7 19.7 14.2C20.2 14.6 20.3 15.4 19.8 16L16.8 19.5C16.1 20.3 15.1 20.7 14 20.7H6.2C5.2 20.7 4.5 20 4.5 19V15.2Z" fill="#ffffff"/></svg></div>`;
    }

    if (kind === "merchant") {
      return `<div class="entity-icon-circle entity-icon-orange${sizeCls}"><svg width="${iconPx}" height="${iconPx}" viewBox="0 0 24 24" fill="#ffffff"><path d="M5.2 5.5H18.8L20.4 10.2C20.4 11.6 19.3 12.7 18 12.7C17 12.7 16.2 12.1 15.9 11.3C15.5 12.1 14.7 12.7 13.7 12.7C12.7 12.7 11.9 12.1 11.6 11.3C11.2 12.1 10.4 12.7 9.4 12.7C8.4 12.7 7.6 12.1 7.3 11.3C6.9 12.1 6.1 12.7 5.2 12.7C3.9 12.7 2.8 11.6 2.8 10.2L4.4 5.5H5.2Z"/><path d="M5.5 13.8H18.5V19.2H14.5V15.8H9.5V19.2H5.5V13.8Z"/></svg></div>`;
    }

    const svgSize = isSmall ? 22 : 38;
    return `<svg width="${svgSize}" height="${svgSize}" viewBox="0 0 24 24" class="flex-shrink-0"><circle cx="12" cy="12" r="10" fill="#ea5f00"/><circle cx="12" cy="8.2" r="3.1" fill="#ffffff"/><path fill="#ffffff" d="M12 19.2c-2.5 0-4.71-1.28-6-3.22.03-1.99 4-3.08 6-3.08 1.99 0 5.97 1.09 6 3.08-1.29 1.94-3.5 3.22-6 3.22z"/></svg>`;
  }

  function renderAmountHtml(amount, type) {
    const isPos = type === "in";
    const prefix = isPos ? "+Rp " : "-Rp ";
    const numStr = (parseInt(amount, 10) || 0).toLocaleString("id-ID");
    return `<span class="amt-prefix">${prefix}</span><span class="amt-num">${numStr}</span>`;
  }

  function parseTxDate(tx) {
    if (!tx) return new Date(0);
    if (tx.date) {
      const m = String(tx.date).trim().match(/^(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4})(?:,\s*(\d{1,2}):(\d{2}))?/);
      if (m) {
        const day = parseInt(m[1], 10);
        const monIdx = MONTHS.findIndex(function (mon) {
          return mon.toLowerCase() === m[2].toLowerCase();
        });
        const year = parseInt(m[3], 10);
        const hh = m[4] ? parseInt(m[4], 10) : 0;
        const mm = m[5] ? parseInt(m[5], 10) : 0;
        if (monIdx >= 0) {
          return new Date(year, monIdx, day, hh, mm, 0);
        }
      }
    }
    if (tx.timestamp) {
      const d = new Date(tx.timestamp);
      if (!isNaN(d.getTime())) return d;
    }
    return new Date(0);
  }

  function buildTransferUrlFromRecent(item) {
    const params = new URLSearchParams();
    if (item.name) params.set("name", item.name);
    if (item.accountNo) params.set("acc", item.accountNo);
    if (item.bank) params.set("bank", item.bank);
    if (item.acquirerFull) params.set("acquirerFull", item.acquirerFull);
    if (item.city) params.set("city", item.city);
    if (item.iconType) params.set("type", item.iconType);
    return "transfer.html?" + params.toString();
  }

  function copyText(text, successMsg, toastId) {
    const val = String(text || "").trim();
    if (!val) return;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(val).catch(function () {});
    } else {
      try {
        const ta = document.createElement("textarea");
        ta.value = val;
        ta.setAttribute("readonly", "");
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      } catch (e) {}
    }
    showToast(successMsg || "Berhasil disalin", toastId);
  }

  function showToast(msg, toastId) {
    const toast = document.getElementById(toastId || "toastMsg");
    if (!toast) return;
    toast.textContent = msg;
    toast.classList.add("show");
    setTimeout(function () {
      toast.classList.remove("show");
    }, 2000);
  }

  function getQueryParams() {
    return new URLSearchParams(window.location.search);
  }

  function registerServiceWorker(swPath) {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register(swPath || './sw.js').catch(function () {});
    }
  }

  return {
    MONTHS: MONTHS,
    formatRupiah: formatRupiah,
    formatDateTime: formatDateTime,
    generateTxId: generateTxId,
    generateRefNo: generateRefNo,
    isValidTxId: isValidTxId,
    escapeHtml: escapeHtml,
    detectEntityKind: detectEntityKind,
    renderEntityIcon: renderEntityIcon,
    renderAmountHtml: renderAmountHtml,
    parseTxDate: parseTxDate,
    buildTransferUrlFromRecent: buildTransferUrlFromRecent,
    copyText: copyText,
    showToast: showToast,
    getQueryParams: getQueryParams,
    registerServiceWorker: registerServiceWorker
  };
})();
