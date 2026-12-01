const firebaseConfig = {
  apiKey: "AIzaSyBU5RVukGTvfvbC1h3ok6uvNkhaTDnhies",
  authDomain: "payment-luq.firebaseapp.com",
  databaseURL: "https://payment-luq-default-rtdb.firebaseio.com",
  projectId: "payment-luq",
  storageBucket: "payment-luq.firebasestorage.app",
  messagingSenderId: "611656038580",
  appId: "1:611656038580:web:31dda399a5c102dc2b7fe1"
};

const DEFAULT_SEABANK_DATA = {
  user: {
    name: "Muhammad Lukman Hakim",
    shortName: "Muhammad Lukma...",
    accountNo: "9012 3567 0345",
    cleanAccountNo: "901235670345",
    totalSaldo: 1250000,
    tabungan: 250000,
    deposito: 1000000
  },
  recentTransfers: [
    {
      id: "rec_warkop",
      name: "WARKOP SAE GEDANGAN",
      bank: "BRI",
      acquirerFull: "BANK BRI",
      accountNo: "9360-0002-0040-4892-866",
      city: "SIDOARJO",
      iconType: "merchant"
    },
    {
      id: "rec_1",
      name: "Muhammad Wildan Al Musthofa",
      bank: "SeaBank",
      accountNo: "901181563942",
      iconType: "seabank"
    },
    {
      id: "rec_2",
      name: "Moh Muzakki",
      bank: "BRI",
      accountNo: "008601160900500",
      iconType: "user"
    },
    {
      id: "rec_3",
      name: "Shopeepay Ahmxx Tsaxxx Novx...",
      bank: "ShopeePay",
      accountNo: "085746307306",
      iconType: "shopee"
    }
  ],
  transactions: [
    {
      id: "tx_1",
      title: "SeaBank Pinjam",
      desc: "Pembayaran Pinjaman",
      date: "21 Nov 2026, 04:16",
      timestamp: 1795304160000,
      amount: 99019,
      type: "out",
      category: "pinjaman"
    },
    {
      id: "tx_2",
      title: "WARKOP SAE GEDANGAN",
      desc: "Pembayaran QRIS",
      date: "20 Nov 2026, 23:37",
      timestamp: 1795287420000,
      amount: 10000,
      type: "out",
      category: "qris",
      txId: "2026112043501065105726247",
      refNo: "00F8001VT1J7",
      terminalId: "A01",
      acquirer: "BANK BRI",
      recipientCity: "SIDOARJO",
      method: "QRIS",
      recipientName: "WARKOP SAE GEDANGAN"
    }
  ],
  lastTransaction: {
    title: "WARKOP SAE GEDANGAN",
    recipientName: "WARKOP SAE GEDANGAN",
    recipientCity: "SIDOARJO",
    acquirer: "BANK BRI",
    acquirerShort: "BRI",
    acquirerPan: "9360-0002-0040-4892-866",
    amount: 10000,
    txId: "2026112043501065105726247",
    refNo: "00F8001VT1J7",
    terminalId: "A01",
    method: "QRIS",
    time: "20 Nov 2026, 23:37",
    senderName: "Muhammad Lukman Hakim",
    senderAccount: "********0345"
  }
};

const SeaBankDB = (function () {
  const STORAGE_KEY = "seabank_data_v1";
  let cache = null;
  let listeners = [];
  let statusListeners = [];
  let rtdbStatus = "connecting";
  let firebaseInitialized = false;
  let rtdbRef = null;

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getLocalData() {
    if (cache) return cache;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        cache = JSON.parse(raw);
        if (!cache.user) cache.user = clone(DEFAULT_SEABANK_DATA.user);
        if (!Array.isArray(cache.recentTransfers)) cache.recentTransfers = clone(DEFAULT_SEABANK_DATA.recentTransfers);
        if (!Array.isArray(cache.transactions)) cache.transactions = clone(DEFAULT_SEABANK_DATA.transactions);
        if (!cache.lastTransaction) cache.lastTransaction = clone(DEFAULT_SEABANK_DATA.lastTransaction);
        return cache;
      }
    } catch (e) { }

    cache = clone(DEFAULT_SEABANK_DATA);
    saveLocalData(cache);
    return cache;
  }

  function saveLocalData(data) {
    cache = data;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) { }
    notifyChange();
  }

  function setStatus(status) {
    rtdbStatus = status;
    statusListeners.forEach(function (fn) {
      try { fn(status); } catch (e) { }
    });
  }

  function notifyChange() {
    listeners.forEach(function (fn) {
      try { fn(clone(cache)); } catch (e) { }
    });
  }

  function syncToRTDB(data) {
    if (!rtdbRef) return;
    rtdbRef.set(data).then(function () {
      setStatus("connected");
    }).catch(function (err) {
      if (err && (err.code === "PERMISSION_DENIED" || (err.message && err.message.includes("permission_denied")))) {
        setStatus("permission_denied");
      } else {
        setStatus("error");
      }
    });
  }

  function mergeCloudData(cloudData) {
    if (!cloudData || typeof cloudData !== "object") return;
    const local = getLocalData();
    const merged = {
      user: Object.assign({}, local.user, cloudData.user || {}),
      recentTransfers: Array.isArray(cloudData.recentTransfers)
        ? cloudData.recentTransfers
        : (cloudData.recentTransfers ? Object.values(cloudData.recentTransfers) : local.recentTransfers),
      transactions: Array.isArray(cloudData.transactions)
        ? cloudData.transactions
        : (cloudData.transactions ? Object.values(cloudData.transactions) : local.transactions),
      lastTransaction: Object.assign({}, local.lastTransaction, cloudData.lastTransaction || {})
    };
    saveLocalData(merged);
    setStatus("connected");
  }

  function init() {
    getLocalData();

    if (typeof firebase === "undefined") {
      setStatus("offline");
      return;
    }

    try {
      let app;
      if (firebase.apps && firebase.apps.length > 0) {
        app = firebase.apps[0];
      } else {
        app = firebase.initializeApp(firebaseConfig);
      }
      firebaseInitialized = true;
      const db = firebase.database(app);
      rtdbRef = db.ref("seabank");

      db.ref(".info/connected").on("value", function (snap) {
        const isOnline = !!snap.val();
        if (!isOnline && rtdbStatus === "connected") {
          setStatus("offline");
        }
      });

      rtdbRef.once("value").then(function (snap) {
        const val = snap.val();
        if (val) {
          mergeCloudData(val);
        } else {
          syncToRTDB(cache);
        }
      }).catch(function (err) {
        if (err && (err.code === "PERMISSION_DENIED" || (err.message && err.message.includes("permission_denied")))) {
          setStatus("permission_denied");
        } else {
          setStatus("error");
        }
      });

      rtdbRef.on("value", function (snap) {
        const val = snap.val();
        if (val) {
          mergeCloudData(val);
        }
      }, function (err) {
        if (err && (err.code === "PERMISSION_DENIED" || (err.message && err.message.includes("permission_denied")))) {
          setStatus("permission_denied");
        }
      });
    } catch (e) {
      setStatus("error");
    }
  }

  function getData() {
    return clone(getLocalData());
  }

  function saveData(data) {
    saveLocalData(data);
    syncToRTDB(data);
  }

  function getUser() {
    return clone(getLocalData().user);
  }

  function saveUser(newUserData) {
    const data = getLocalData();
    const updated = Object.assign({}, data.user, newUserData);
    if (updated.accountNo && !updated.cleanAccountNo) {
      updated.cleanAccountNo = updated.accountNo.replace(/\s+/g, "");
    }
    if (typeof updated.tabungan === "number" && typeof updated.deposito === "number") {
      updated.totalSaldo = updated.tabungan + updated.deposito;
    }
    data.user = updated;
    saveData(data);
    return updated;
  }

  function getRecentTransfers() {
    return clone(getLocalData().recentTransfers || []);
  }

  function saveRecentTransfers(list) {
    const data = getLocalData();
    data.recentTransfers = list;
    saveData(data);
  }

  function addRecentTransfer(item) {
    const data = getLocalData();
    let list = data.recentTransfers || [];
    const cleanAcc = (item.accountNo || "").replace(/\s+/g, "");
    list = list.filter(function (r) {
      return (r.accountNo || "").replace(/\s+/g, "") !== cleanAcc;
    });
    const newItem = {
      id: item.id || ("rec_" + Date.now()),
      name: item.name || "Penerima",
      bank: item.bank || "SeaBank",
      accountNo: item.accountNo || "",
      city: item.city || "",
      iconType: item.iconType || "seabank"
    };
    list.unshift(newItem);
    if (list.length > 10) list = list.slice(0, 10);
    data.recentTransfers = list;
    saveData(data);
    return newItem;
  }

  function deleteRecentTransfer(id) {
    const data = getLocalData();
    data.recentTransfers = (data.recentTransfers || []).filter(function (r) {
      return r.id !== id;
    });
    saveData(data);
  }

  function getTransactions() {
    return clone(getLocalData().transactions || []);
  }

  function saveTransactions(list) {
    const data = getLocalData();
    data.transactions = list;
    saveData(data);
  }

  function addTransaction(tx) {
    const data = getLocalData();
    let list = data.transactions || [];
    const newTx = Object.assign({
      id: tx.id || ("tx_" + Date.now()),
      title: tx.title || "Transaksi",
      desc: tx.desc || "Transfer",
      date: tx.date || new Date().toLocaleString("id-ID"),
      timestamp: tx.timestamp || Date.now(),
      amount: typeof tx.amount === "number" ? tx.amount : parseInt(tx.amount || "0", 10),
      type: tx.type || "out",
      category: tx.category || "transfer"
    }, tx);

    list.unshift(newTx);
    data.transactions = list;

    if (newTx.type === "out" && typeof data.user.tabungan === "number") {
      data.user.tabungan = Math.max(0, data.user.tabungan - newTx.amount);
      data.user.totalSaldo = data.user.tabungan + (data.user.deposito || 0);
    } else if (newTx.type === "in" && typeof data.user.tabungan === "number") {
      data.user.tabungan = data.user.tabungan + newTx.amount;
      data.user.totalSaldo = data.user.tabungan + (data.user.deposito || 0);
    }

    if (tx.recipientName) {
      data.lastTransaction = {
        title: tx.title || tx.recipientName,
        recipientName: tx.recipientName,
        recipientCity: tx.recipientCity || "INDONESIA",
        acquirer: tx.acquirer || (tx.bank ? tx.bank.toUpperCase() : "BANK BRI"),
        acquirerShort: tx.acquirerShort || tx.bank || tx.acquirer || "BRI",
        acquirerPan: tx.acquirerPan || tx.recipientAccount || "",
        amount: newTx.amount,
        txId: tx.txId || ("2026" + Date.now()),
        refNo: tx.refNo || ("00F8" + Math.random().toString(36).substring(2, 10).toUpperCase()),
        terminalId: tx.terminalId || "A01",
        method: tx.method || (tx.category === "qris" ? "QRIS" : "SeaBank Transfer"),
        time: tx.date,
        senderName: data.user.name,
        senderAccount: "********" + (data.user.cleanAccountNo || "").slice(-4)
      };
    }

    saveData(data);
    return newTx;
  }

  function deleteTransaction(id) {
    const data = getLocalData();
    data.transactions = (data.transactions || []).filter(function (t) {
      return t.id !== id;
    });
    saveData(data);
  }

  function getLastTransaction() {
    return clone(getLocalData().lastTransaction || DEFAULT_SEABANK_DATA.lastTransaction);
  }

  function saveLastTransaction(tx) {
    const data = getLocalData();
    data.lastTransaction = tx;
    saveData(data);
  }

  function resetDefaultData() {
    saveData(clone(DEFAULT_SEABANK_DATA));
  }

  function onDataChange(callback) {
    if (typeof callback === "function") {
      listeners.push(callback);
    }
  }

  function onSyncStatus(callback) {
    if (typeof callback === "function") {
      statusListeners.push(callback);
      try { callback(rtdbStatus); } catch (e) { }
    }
  }

  function getSyncStatus() {
    return rtdbStatus;
  }

  try {
    init();
  } catch (e) { }

  return {
    getData: getData,
    saveData: saveData,
    getUser: getUser,
    saveUser: saveUser,
    getRecentTransfers: getRecentTransfers,
    saveRecentTransfers: saveRecentTransfers,
    addRecentTransfer: addRecentTransfer,
    deleteRecentTransfer: deleteRecentTransfer,
    getTransactions: getTransactions,
    saveTransactions: saveTransactions,
    addTransaction: addTransaction,
    deleteTransaction: deleteTransaction,
    getLastTransaction: getLastTransaction,
    saveLastTransaction: saveLastTransaction,
    resetDefaultData: resetDefaultData,
    onDataChange: onDataChange,
    onSyncStatus: onSyncStatus,
    getSyncStatus: getSyncStatus,
    init: init
  };
})();
