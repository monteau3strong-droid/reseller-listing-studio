// Fee engine. Defaults come from public marketplace fee pages as quoted in competitor listings (verified Dec 19 2026 against eBay, Depop, Mercari help pages and Poshmark/reseller guides). eBay uses the standard 13.6% + per-order fee.
// They are DEFAULTS: the UI lets the user edit every number, and the footer tells them to verify.
(function (root) {
  const PLATFORMS = {
    poshmark: { name: 'Poshmark', rule: 'poshmark' },
    depop:    { name: 'Depop',    percent: 0,     processingPercent: 3.3, processingFixed: 0.45 },
    ebay:     { name: 'eBay',     percent: 13.6,  processingPercent: 0,   processingFixed: 0, perOrder: (price) => (price <= 10 ? 0.30 : 0.40) },
    mercari:  { name: 'Mercari',  percent: 10,    processingPercent: 0,   processingFixed: 0 }, // 10%, no separate processing fee on listings created/updated since Jan 2025
  };

  function round2(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

  // Returns total platform fees in currency units for a given sale price.
  function fees(platformKey, price, overrides) {
    const p = Object.assign({}, PLATFORMS[platformKey], overrides || {});
    if (!PLATFORMS[platformKey]) throw new Error('Unknown platform: ' + platformKey);
    if (!(price >= 0)) throw new Error('Price must be >= 0');
    if (p.rule === 'poshmark') return round2(price < 15 ? 2.95 : price * 0.20);
    return round2(price * (p.percent / 100) + price * (p.processingPercent / 100) + p.processingFixed + (p.perOrder && price > 0 ? p.perOrder(price) : 0));
  }

  // price = sale price, cost = what the item cost the seller, shipping = shipping the seller pays.
  function profit(platformKey, { price, cost = 0, shipping = 0 }, overrides) {
    const f = fees(platformKey, price, overrides);
    const net = round2(price - f - cost - shipping);
    const margin = price > 0 ? round2((net / price) * 100) : 0;
    const roi = cost > 0 ? round2((net / cost) * 100) : null;
    return { fees: f, net, margin, roi };
  }

  // Minimum price (to the cent) that clears a target net profit. Fees round to cents and
  // Poshmark jumps at $15, so net is not monotonic: scan cents instead of trusting a search.
  function breakEvenPrice(platformKey, { cost = 0, shipping = 0, targetNet = 0 }, overrides) {
    const start = Math.max(0, Math.floor((cost + shipping + targetNet) * 100));
    for (let c = start; c <= start + 2000000; c++) {
      const price = c / 100;
      if (profit(platformKey, { price, cost, shipping }, overrides).net >= targetNet - 1e-9) return price;
    }
    return null;
  }

  const api = { PLATFORMS, fees, profit, breakEvenPrice };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Fees = api;
})(typeof self !== 'undefined' ? self : this);
