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
    copyText: copyText,
    showToast: showToast,
    getQueryParams: getQueryParams,
    registerServiceWorker: registerServiceWorker
  };
})();
