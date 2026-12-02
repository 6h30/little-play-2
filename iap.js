/* Little Play 2: one-time "unlock all games" purchase. Only the iPhone/iPad and Android apps sell it;
   the free web version (and anything that is not the native app) keeps every game open. */
(function () {
  'use strict';
  const CFG = {
    product: 'app.littleplay.steam.unlock',          // the in-app purchase id (same text in App Store Connect and Google Play)
    storeKey: 'littleplay2-unlocked',
    free: ['float', 'robot', 'tower', 'mixer', 'count'],   // one game from each of the five subjects stays free
    allGames: () => BE.GAMES.length,
    name: 'Little Play 2'
  };

  const cap = window.Capacitor;
  const native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
  const plugin = () => (native && cap.Plugins && cap.Plugins.NativePurchases) || null;
  let owned = !native, price = '', busy = false, shopEl = null;
  const listeners = [];
  try { if (native && localStorage.getItem(CFG.storeKey) === '1') owned = true; } catch (e) { }

  const emit = () => listeners.forEach(f => { try { f(); } catch (e) { } });
  function setOwned(v) {
    if (v === owned) return;
    owned = v;
    try { localStorage.setItem(CFG.storeKey, v ? '1' : '0'); } catch (e) { }
    emit(); paintShop();
  }

  async function refresh() {            // ask the store what this account owns (also catches a refund)
    const p = plugin(); if (!p) return;
    try {
      const r = await p.getPurchases({ productType: 'inapp', onlyCurrentEntitlements: true });
      const mine = ((r && r.purchases) || []).find(t => t.productIdentifier === CFG.product);
      if (mine) setOwned(!mine.revocationDate);
    } catch (e) { }
  }
  async function loadPrice() {
    const p = plugin(); if (!p || price) return;
    try {
      const r = await p.getProduct({ productIdentifier: CFG.product, productType: 'inapp' });
      if (r && r.product && r.product.priceString) { price = r.product.priceString; paintShop(); }
    } catch (e) { }
  }
  const say = t => { if (shopEl) shopEl.querySelector('.iap-msg').textContent = t || ''; };
  function setBusy(v) { busy = v; if (shopEl) shopEl.querySelectorAll('button').forEach(b => { b.disabled = v; }); }

  async function buy() {
    const p = plugin(); if (!p || busy) return;
    setBusy(true); say('Opening the store…');
    try {
      await p.purchaseProduct({ productIdentifier: CFG.product, productType: 'inapp', isConsumable: false, autoAcknowledgePurchases: true });
      setOwned(true); say('');
    } catch (e) {
      const code = String((e && (e.code || e.message)) || '');
      if (/cancel/i.test(code)) say('');
      else if (/pending/i.test(code)) say('The purchase is waiting for approval. The games unlock as soon as it goes through.');
      else say('The purchase did not go through. Nothing was charged. Please try again in a moment.');
    }
    setBusy(false);
  }
  async function restore() {
    const p = plugin(); if (!p || busy) return;
    setBusy(true); say('Checking your purchases…');
    try { await p.restorePurchases(); } catch (e) { }
    await refresh();
    say(owned ? '' : 'No earlier purchase was found for this account.');
    setBusy(false);
  }

  /* ---------- The unlock sheet (always opened after the grown-ups check) ---------- */
  const css = document.createElement('style');
  css.textContent = `
  #iapShop { position: fixed; inset: 0; z-index: 140; background: rgba(40, 30, 70, .72); display: flex; align-items: center; justify-content: center; padding: 14px; }
  #iapShop.hidden { display: none; }
  .iap-card { background: #fffaf0; border-radius: 26px; padding: 22px 20px 18px; width: min(420px, 100%); max-height: 100%; overflow-y: auto; text-align: center; font-size: 16px; line-height: 1.45; color: #3b3355; touch-action: pan-y; }
  .iap-ic { font-size: 54px; line-height: 1; }
  .iap-card h2 { margin: 6px 0 4px; font-size: 24px; }
  .iap-card ul { list-style: none; margin: 12px 0; padding: 0; text-align: left; display: inline-block; }
  .iap-card li { padding: 3px 0; }
  .iap-card li::before { content: '✓ '; color: #2d9a5b; font-weight: 800; }
  .iap-buy { display: block; width: 100%; background: #ffcf40; border-radius: 16px; padding: 14px; font-size: 20px; font-weight: 800; min-height: 54px; margin-top: 6px; }
  .iap-alt { display: block; width: 100%; background: #efe6ff; border-radius: 14px; padding: 12px; font-weight: 800; min-height: 46px; margin-top: 10px; }
  .iap-card button:disabled { opacity: .55; }
  .iap-msg { min-height: 20px; margin: 10px 0 0; font-size: 14px; color: #6d6385; }
  .iap-small { font-size: 13px; color: #6d6385; margin: 8px 0 0; }
  .iap-done { color: #2d9a5b; font-weight: 800; font-size: 18px; margin: 12px 0; }
  .card.locked { position: relative; }
  .card.locked > .ic, .card.locked > .lb { opacity: .55; }
  .card .lockbadge { position: absolute; top: 8%; right: 8%; width: 26%; height: 26%; border-radius: 50%; background: #fffaf0; box-shadow: 0 2px 0 rgba(0,0,0,.12); display: flex; align-items: center; justify-content: center; font-size: calc(var(--s) * .14); }
  `;
  document.head.appendChild(css);

  function buildShop() {
    shopEl = document.createElement('div');
    shopEl.id = 'iapShop'; shopEl.className = 'hidden';
    shopEl.innerHTML = `<div class="iap-card" role="dialog" aria-label="Unlock all games">
      <div class="iap-ic">⭐</div>
      <h2 class="iap-title"></h2>
      <ul class="iap-list"></ul>
      <div class="iap-done hidden">✓ All games are unlocked. Thank you!</div>
      <button class="iap-buy"></button>
      <button class="iap-alt iap-restore">Restore my purchase</button>
      <button class="iap-alt iap-later">Not now</button>
      <p class="iap-msg" aria-live="polite"></p>
      <p class="iap-small">One payment, no subscription. Paid through your App Store or Google Play account.</p>
    </div>`;
    document.body.appendChild(shopEl);
    shopEl.querySelector('.iap-buy').addEventListener('click', buy);
    shopEl.querySelector('.iap-restore').addEventListener('click', restore);
    shopEl.querySelector('.iap-later').addEventListener('click', closeShop);
    shopEl.addEventListener('click', e => { if (e.target === shopEl) closeShop(); });
  }
  function paintShop() {
    if (!shopEl) return;
    const n = CFG.allGames(), extra = n - CFG.free.length;
    shopEl.querySelector('.iap-title').textContent = owned ? 'Everything is unlocked' : 'Unlock all ' + n + ' games';
    shopEl.querySelector('.iap-list').innerHTML = `<li>${extra} more games to play</li><li>Yours forever, on this account</li><li>No ads, no subscription, no tracking</li>`;
    shopEl.querySelector('.iap-list').classList.toggle('hidden', owned);
    shopEl.querySelector('.iap-done').classList.toggle('hidden', !owned);
    const b = shopEl.querySelector('.iap-buy');
    b.classList.toggle('hidden', owned); shopEl.querySelector('.iap-restore').classList.toggle('hidden', owned);
    b.textContent = price ? 'Unlock for ' + price : 'Unlock all games';
    shopEl.querySelector('.iap-later').textContent = owned ? 'Close' : 'Not now';
  }
  function openShop() {
    if (!native) return;
    if (!shopEl) buildShop();
    paintShop(); say(''); setBusy(false);
    shopEl.classList.remove('hidden');
    loadPrice(); refresh();
  }
  function closeShop() {
    if (!shopEl || shopEl.classList.contains('hidden')) return false;
    shopEl.classList.add('hidden'); return true;
  }

  window.BE = window.BE || {};
  BE.iap = {
    enabled: native,
    isOwned: () => owned,
    isLocked: g => native && !owned && CFG.free.indexOf(g.id) < 0,
    openShop, closeShop, restore, refresh,
    onChange: f => listeners.push(f)
  };
  if (native) { refresh(); loadPrice(); document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); }); }
})();
