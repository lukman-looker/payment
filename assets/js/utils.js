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
    const day = d.getDate();
    const month = MONTHS[d.getMonth()];
    const year = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    return day + ' ' + month + ' ' + year + ', ' + hh + ':' + mm;
  }

  function generateTxId(dateObj) {
    const d = dateObj instanceof Date ? dateObj : new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `${year}${month}${day}435010651057${rand}`;
  }

  function generateRefNo() {
    const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
    let out = "00F8";
    for (let i = 0; i < 8; i++) {
      out += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return out;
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
    showToast: showToast,
    getQueryParams: getQueryParams,
    registerServiceWorker: registerServiceWorker
  };
})();
