const firebaseConfig = {
  apiKey: "AIzaSyBU5RVukGTvfvbC1h3ok6uvNkhaTDnhies",
  authDomain: "payment-luq.firebaseapp.com",
  databaseURL: "https://payment-luq-default-rtdb.firebaseio.com",
  projectId: "payment-luq",
  storageBucket: "payment-luq.firebasestorage.app",
  messagingSenderId: "611656038580",
  appId: "1:611656038580:web:31dda399a5c102dc2b7fe1"
};

const EMPTY_SEABANK_DATA = {
  user: {
    name: "",
    shortName: "",
    accountNo: "",
    cleanAccountNo: "",
    totalSaldo: 0,
    tabungan: 0,
    deposito: 0
  },
  recentTransfers: [],
  transactions: [],
  lastTransaction: null
};

const SeaBankDB = (function () {
  const STORAGE_KEY = "seabank_data_v1";
  let cache = null;
  let listeners = [];
  let statusListeners = [];
  let rtdbStatus = "connecting";
  let rtdbRef = null;

  function clone(obj) {
    if (obj === null || typeof obj === "undefined") return obj;
    return JSON.parse(JSON.stringify(obj));
  }

  function buildStableTxId(ts, category) {
    const d = new Date(ts || Date.now());
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    const sec = (d.getHours() * 3600) + (d.getMinutes() * 60) + d.getSeconds();
    const seq = String((d.getDate() * 510000000) + (sec * 5600) + (Math.abs(ts || 0) % 9999)).padStart(11, "0").slice(-11);
    const suffix = (category === "shopeepay" || category === "instant") ? "99" : "47";
    return `${year}${month}${day}4350${seq}${suffix}`;
  }

  function isNumericTxId(val) {
    return /^\d{20,30}$/.test(String(val || "").trim());
  }

  function normalizeTransaction(tx) {
    if (!tx || typeof tx !== "object") return null;
    const copy = Object.assign({}, tx);
    const validTxId = isNumericTxId(copy.txId)
      ? String(copy.txId).trim()
      : (isNumericTxId(copy.id) ? String(copy.id).trim() : buildStableTxId(copy.timestamp, copy.category));
    copy.txId = validTxId;
    if (!copy.id || !isNumericTxId(copy.id)) {
      copy.id = validTxId;
    }
    return copy;
  }

  function getLocalData() {
    if (cache) return cache;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        cache = {
          user: Object.assign({}, EMPTY_SEABANK_DATA.user, parsed.user || {}),
          recentTransfers: Array.isArray(parsed.recentTransfers) ? parsed.recentTransfers : [],
          transactions: Array.isArray(parsed.transactions)
            ? parsed.transactions.map(normalizeTransaction).filter(Boolean)
            : [],
          lastTransaction: parsed.lastTransaction ? normalizeTransaction(parsed.lastTransaction) : null
        };
        return cache;
      }
    } catch (e) { }

    cache = clone(EMPTY_SEABANK_DATA);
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
    const rawTxList = Array.isArray(cloudData.transactions)
      ? cloudData.transactions
      : (cloudData.transactions ? Object.values(cloudData.transactions) : []);
    const rawRecents = Array.isArray(cloudData.recentTransfers)
      ? cloudData.recentTransfers
      : (cloudData.recentTransfers ? Object.values(cloudData.recentTransfers) : []);

    const merged = {
      user: Object.assign({}, EMPTY_SEABANK_DATA.user, cloudData.user || {}),
      recentTransfers: rawRecents,
      transactions: rawTxList.map(normalizeTransaction).filter(Boolean),
      lastTransaction: cloudData.lastTransaction ? normalizeTransaction(cloudData.lastTransaction) : null
    };
    saveLocalData(merged);
    setStatus("connected");
  }

  function refreshFromCloud() {
    if (!rtdbRef) return;
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (e) { }
    rtdbRef.once("value").then(function (snap) {
      const val = snap.val();
      if (val) {
        mergeCloudData(val);
      } else {
        saveLocalData(clone(EMPTY_SEABANK_DATA));
      }
    }).catch(function () {
      setStatus("error");
    });
  }

  function init() {
    getLocalData();

    if (typeof firebase === "undefined") {
      setStatus("offline");
      return;
    }

    try {
      const app = (firebase.apps && firebase.apps.length > 0)
        ? firebase.apps[0]
        : firebase.initializeApp(firebaseConfig);
      const db = firebase.database(app);
      rtdbRef = db.ref("seabank");

      db.ref(".info/connected").on("value", function (snap) {
        const isOnline = !!snap.val();
        if (!isOnline && rtdbStatus === "connected") {
          setStatus("offline");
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
        } else {
          setStatus("error");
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
    if (updated.accountNo) {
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
      name: item.name || "",
      bank: item.bank || "",
      acquirerFull: item.acquirerFull || item.bank || "",
      accountNo: item.accountNo || "",
      city: item.city || "",
      iconType: item.iconType || "user"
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

  function toggleRecentFavorite(id, index) {
    const data = getLocalData();
    const list = data.recentTransfers || [];
    let target = list.find(function (r) { return r && id && r.id === id; });
    if (!target && typeof index === "number" && list[index]) {
      target = list[index];
    }
    if (!target) return false;
    target.favorite = !target.favorite;
    data.recentTransfers = list;
    saveData(data);
    return target.favorite;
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
    const ts = tx.timestamp || Date.now();
    const cat = tx.category || "transfer";
    const resolvedTxId = isNumericTxId(tx.txId)
      ? String(tx.txId).trim()
      : (isNumericTxId(tx.id) ? String(tx.id).trim() : buildStableTxId(ts, cat));

    const newTx = Object.assign({
      title: tx.title || "",
      desc: tx.desc || "",
      date: tx.date || "",
      timestamp: ts,
      amount: typeof tx.amount === "number" ? tx.amount : parseInt(tx.amount || "0", 10),
      type: tx.type || "out",
      category: cat
    }, tx, {
      id: resolvedTxId,
      txId: resolvedTxId
    });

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
        id: resolvedTxId,
        txId: resolvedTxId,
        title: tx.title || tx.recipientName,
        recipientName: tx.recipientName,
        recipientCity: tx.recipientCity || "",
        recipientAccount: tx.recipientAccount || "",
        acquirer: tx.acquirer || tx.bank || "",
        acquirerShort: tx.acquirerShort || tx.bank || tx.acquirer || "",
        acquirerPan: tx.acquirerPan || "",
        amount: newTx.amount,
        refNo: typeof tx.refNo === "string" ? tx.refNo : "",
        terminalId: tx.terminalId || "",
        category: cat,
        method: tx.method || "",
        product: tx.product || "",
        note: tx.note || "",
        time: tx.date || "",
        senderName: data.user.name || "",
        senderAccount: data.user.cleanAccountNo || (data.user.accountNo || "").replace(/\s+/g, "")
      };
    }

    saveData(data);
    return newTx;
  }

  function deleteTransaction(id) {
    const data = getLocalData();
    data.transactions = (data.transactions || []).filter(function (t) {
      return t.id !== id && t.txId !== id;
    });
    saveData(data);
  }

  function getLastTransaction() {
    const local = getLocalData();
    if (local.lastTransaction) return clone(local.lastTransaction);
    if (local.transactions && local.transactions.length > 0) return clone(local.transactions[0]);
    return null;
  }

  function saveLastTransaction(tx) {
    const data = getLocalData();
    data.lastTransaction = normalizeTransaction(tx);
    saveData(data);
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
    toggleRecentFavorite: toggleRecentFavorite,
    getTransactions: getTransactions,
    saveTransactions: saveTransactions,
    addTransaction: addTransaction,
    deleteTransaction: deleteTransaction,
    getLastTransaction: getLastTransaction,
    saveLastTransaction: saveLastTransaction,
    refreshFromCloud: refreshFromCloud,
    onDataChange: onDataChange,
    onSyncStatus: onSyncStatus,
    getSyncStatus: getSyncStatus,
    init: init
  };
})();
