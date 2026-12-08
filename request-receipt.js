'use strict';
((root) => {
  const key = 'ppr-advisory-receipt-v1';
  // This local receipt controls navigation, not authentication or CRM identity.
  function load(storage, now = Date.now()) {
    try {
      const value = JSON.parse(storage.getItem(key));
      const age = now - value.savedAt;
      return value.version === 1 && value.accepted === true && Number.isFinite(value.savedAt) && age >= 0 && age <= 86400000 ? value : null;
    } catch { return null; }
  }
  function save(storage) {
    try {
      storage.setItem(key, JSON.stringify({version:1, accepted:true, savedAt:Date.now()}));
      return Boolean(load(storage));
    } catch { return false; }
  }
  const api = Object.freeze({load, save});
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else {
    root.PPRRequestReceipt = api;
    if (root.document.currentScript?.hasAttribute('data-confirmation-guard')) {
      let receipt = null;
      try { receipt = load(root.sessionStorage); } catch {}
      if (!receipt) root.location.replace('/solicitar-asesoria/');
      else root.document.documentElement.hidden = false;
    }
  }
})(typeof window === 'undefined' ? globalThis : window);
