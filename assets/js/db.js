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
  lastTransaction: null,
  _syncPending: false,
  _localVersion: 0,
  _deletedTxIds: [],
  _deletedRecentTransferIds: []
};

const SeaBankDB = (function () {
  const STORAGE_KEY = "seabank_data_v1";
  let cache = null;
  let listeners = [];
  let statusListeners = [];
  let rtdbStatus = "connecting";
  let rtdbRef = null;
  let cloudInitialized = false;
  let firebaseLoadPromise = null;
  let syncInProgress = false;
  let syncRequested = false;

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
          lastTransaction: parsed.lastTransaction ? normalizeTransaction(parsed.lastTransaction) : null,
          _syncPending: !!parsed._syncPending,
          _localVersion: Number(parsed._localVersion) || 0,
          _deletedTxIds: Array.isArray(parsed._deletedTxIds) ? parsed._deletedTxIds : [],
          _deletedRecentTransferIds: Array.isArray(parsed._deletedRecentTransferIds)
            ? parsed._deletedRecentTransferIds
            : []
        };
        return cache;
      }
    } catch (e) { }

    cache = clone(EMPTY_SEABANK_DATA);
    return cache;
  }

  function saveLocalData(data) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      setStatus("storage_error");
      throw e;
    }
    cache = data;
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
    if (!cloudInitialized) {
      syncRequested = true;
      return;
    }
    if (syncInProgress) {
      syncRequested = true;
      return;
    }

    syncInProgress = true;
    setStatus("syncing");
    const syncedVersion = data._localVersion || 0;
    const payload = clone(data);
    delete payload._syncPending;
    delete payload._localVersion;
    delete payload._deletedTxIds;
    delete payload._deletedRecentTransferIds;
    payload.transactions = (payload.transactions || []).map(function (tx) {
      return Object.assign({}, tx, tx.syncStatus === "pending" ? { syncStatus: "synced" } : {});
    });

    rtdbRef.set(payload).then(function () {
      const local = getLocalData();
      const syncedIds = new Set(payload.transactions.map(function (tx) { return tx.txId || tx.id; }));
      if ((local._localVersion || 0) === syncedVersion) {
        local.transactions = (local.transactions || []).map(function (tx) {
          return syncedIds.has(tx.txId || tx.id) && tx.syncStatus === "pending"
            ? Object.assign({}, tx, { syncStatus: "synced" })
            : tx;
        });
        local._syncPending = false;
        local._deletedTxIds = [];
        local._deletedRecentTransferIds = [];
      }
      saveLocalData(local);
      setStatus(local._syncPending ? "syncing" : "connected");
    }).catch(function (err) {
      if (err && (err.code === "PERMISSION_DENIED" || (err.message && err.message.includes("permission_denied")))) {
        setStatus("permission_denied");
      } else {
        setStatus(navigator.onLine === false ? "offline" : "error");
      }
    }).then(function () {
      syncInProgress = false;
      const shouldRetry = syncRequested;
      syncRequested = false;
      if (shouldRetry && getLocalData()._syncPending && navigator.onLine !== false) {
        syncToRTDB(getLocalData());
      }
    });
  }

  function mergeCloudData(cloudData) {
    if (!cloudData || typeof cloudData !== "object") return;
    const local = getLocalData();
    const rawTxList = Array.isArray(cloudData.transactions)
      ? cloudData.transactions
      : (cloudData.transactions ? Object.values(cloudData.transactions) : []);
    const rawRecents = Array.isArray(cloudData.recentTransfers)
      ? cloudData.recentTransfers
      : (cloudData.recentTransfers ? Object.values(cloudData.recentTransfers) : []);

    const deletedTxIds = local._deletedTxIds || [];
    const remoteTransactions = rawTxList.map(normalizeTransaction).filter(function (tx) {
      return tx && deletedTxIds.indexOf(tx.txId || tx.id) === -1;
    });
    const transactionsById = new Map();
    remoteTransactions.forEach(function (tx) {
      transactionsById.set(tx.txId || tx.id, tx);
    });
    if (local._syncPending) {
      (local.transactions || []).forEach(function (tx) {
        const key = tx.txId || tx.id;
        const cloudTx = transactionsById.get(key);
        transactionsById.set(key, cloudTx
          ? Object.assign({}, tx, cloudTx, { syncStatus: "synced" })
          : tx);
      });
    }

    const deletedRecentIds = local._deletedRecentTransferIds || [];
    const recentTransfers = rawRecents.filter(function (item) {
      return deletedRecentIds.indexOf(item.id) === -1;
    });
    if (local._syncPending) {
      (local.recentTransfers || []).forEach(function (item) {
        const accountNo = (item.accountNo || "").replace(/\s+/g, "");
        const index = recentTransfers.findIndex(function (remoteItem) {
          return (remoteItem.accountNo || "").replace(/\s+/g, "") === accountNo;
        });
        if (index >= 0) recentTransfers.splice(index, 1);
        recentTransfers.unshift(item);
      });
    }

    const merged = {
      user: Object.assign(
        {},
        EMPTY_SEABANK_DATA.user,
        cloudData.user || {},
        local._syncPending && (local.user.name || local.user.accountNo) ? local.user : {}
      ),
      recentTransfers: recentTransfers,
      transactions: Array.from(transactionsById.values()),
      lastTransaction: local._syncPending && local.lastTransaction
        ? local.lastTransaction
        : (cloudData.lastTransaction ? normalizeTransaction(cloudData.lastTransaction) : null),
      _syncPending: !!local._syncPending,
      _localVersion: local._localVersion || 0,
      _deletedTxIds: deletedTxIds.slice(),
      _deletedRecentTransferIds: deletedRecentIds.slice()
    };
    saveLocalData(merged);
    setStatus("connected");
    if (merged._syncPending) syncToRTDB(merged);
  }

  function refreshFromCloud() {
    if (!rtdbRef) return;
    rtdbRef.once("value").then(function (snap) {
      const val = snap.val();
      if (val) {
        mergeCloudData(val);
      } else {
        const local = getLocalData();
        if (local._syncPending) syncToRTDB(local);
        else if (hasLocalData(local)) queueLocalDataForSync(local);
      }
    }).catch(function () {
      setStatus("error");
    });
  }

  function hasLocalData(data) {
    return !!(
      data.user.name
      || data.user.accountNo
      || (data.transactions && data.transactions.length)
      || (data.recentTransfers && data.recentTransfers.length)
      || data.lastTransaction
    );
  }

  function queueLocalDataForSync(data) {
    data._syncPending = true;
    data._localVersion = (data._localVersion || 0) + 1;
    saveLocalData(data);
    syncToRTDB(data);
  }

  function loadFirebaseSdk() {
    if (typeof firebase !== "undefined" && typeof firebase.database === "function") {
      return Promise.resolve();
    }
    if (navigator.onLine === false) {
      setStatus("offline");
      return Promise.resolve();
    }
    if (firebaseLoadPromise) return firebaseLoadPromise;

    function loadScript(src) {
      return new Promise(function (resolve, reject) {
        const script = document.createElement("script");
        script.src = src;
        script.async = true;
        script.onload = resolve;
        script.onerror = function () {
          script.remove();
          reject(new Error("Gagal memuat layanan sinkronisasi"));
        };
        document.head.appendChild(script);
      });
    }

    firebaseLoadPromise = Promise.resolve()
      .then(function () {
        if (typeof firebase === "undefined") {
          return loadScript("https://www.gstatic.com/firebasejs/8.10.1/firebase-app.js");
        }
      })
      .then(function () {
        if (typeof firebase === "undefined" || typeof firebase.database !== "function") {
          return loadScript("https://www.gstatic.com/firebasejs/8.10.1/firebase-database.js");
        }
      })
      .then(function () {
        firebaseLoadPromise = null;
        init();
      })
      .catch(function () {
        firebaseLoadPromise = null;
        setStatus("error");
      });
    return firebaseLoadPromise;
  }

  function init() {
    getLocalData();

    if (typeof firebase === "undefined" || typeof firebase.database !== "function") {
      setStatus(navigator.onLine === false ? "offline" : "connecting");
      loadFirebaseSdk();
      return;
    }

    if (rtdbRef) return;

    try {
      const app = (firebase.apps && firebase.apps.length > 0)
        ? firebase.apps[0]
        : firebase.initializeApp(firebaseConfig);
      const db = firebase.database(app);
      rtdbRef = db.ref("seabank");

      db.ref(".info/connected").on("value", function (snap) {
        const isOnline = !!snap.val();
        if (!isOnline) {
          setStatus("offline");
        } else if (!cloudInitialized) {
          setStatus("connecting");
        } else if (getLocalData()._syncPending) {
          syncToRTDB(getLocalData());
        } else {
          setStatus("connected");
        }
      });

      rtdbRef.on("value", function (snap) {
        cloudInitialized = true;
        const val = snap.val();
        if (val) {
          mergeCloudData(val);
        } else if (getLocalData()._syncPending) {
          syncToRTDB(getLocalData());
        } else if (hasLocalData(getLocalData())) {
          queueLocalDataForSync(getLocalData());
        } else {
          setStatus("connected");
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
    queueLocalDataForSync(data);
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
    data._deletedRecentTransferIds = data._deletedRecentTransferIds || [];
    if (data._deletedRecentTransferIds.indexOf(id) === -1) {
      data._deletedRecentTransferIds.push(id);
    }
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
    const nextIds = new Set((list || []).map(function (tx) { return tx.txId || tx.id; }));
    const deletedIds = data._deletedTxIds || [];
    (data.transactions || []).forEach(function (tx) {
      const id = tx.txId || tx.id;
      if (!nextIds.has(id) && deletedIds.indexOf(id) === -1) deletedIds.push(id);
    });
    data._deletedTxIds = deletedIds;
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
      category: cat,
      syncStatus: "pending"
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
    data._deletedTxIds = data._deletedTxIds || [];
    if (data._deletedTxIds.indexOf(id) === -1) {
      data._deletedTxIds.push(id);
    }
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

  if (typeof window !== "undefined") {
    window.addEventListener("online", function () {
      if (rtdbRef) {
        if (getLocalData()._syncPending) syncToRTDB(getLocalData());
      } else {
        loadFirebaseSdk();
      }
    });
    window.addEventListener("offline", function () {
      setStatus("offline");
    });
  }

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
