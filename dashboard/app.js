// Launch Ledger — static dashboard. No network, no framework.
// Reads META / FACTS / ROWS from data.js (written by main.ts from the snapshot)
// and renders the board, one detail view per protocol, and the filtered views.
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
  var fmtInt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var usd = function (n) { return '$' + fmtInt(n); };
  // Values in ROWS are thousands of dollars.
  var usdK = function (k) {
    if (k >= 1000) return '$' + (k / 1000).toFixed(2) + 'M';
    return '$' + fmtInt(k) + 'K';
  };
  var med = function (a) {
    if (!a.length) return 0;
    var s = a.slice().sort(function (x, y) { return x - y; });
    return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
  };
  var tierName = function (g) { return g === 'W' ? 'Worth' : g === 'M' ? 'Marginal' : 'Skip'; };

  // ---- sorting: click a column head to sort; 1st click desc, 2nd asc, 3rd back to rank order ----
  var sortKey = null, sortDir = -1; // null = rank order (launch value, highest first)
  function sortRows(rows) {
    if (!sortKey) return rows;
    return rows.slice().sort(function (a, b) {
      var d = (a[sortKey] - b[sortKey]) * sortDir;
      return d || (a.k - b.k);
    });
  }
  function sortMark(k) { return sortKey === k ? (sortDir < 0 ? ' ▼' : ' ▲') : ''; }

  // ---- masthead + proof rail (every view carries the same three cards) ----
  $('asof').textContent = FACTS.asOf;
  $('total').textContent = fmtInt(FACTS.total);
  $('account').innerHTML = '<b>' + esc(FACTS.account) + '</b> &nbsp;·&nbsp; watchlist ' + FACTS.watchlist +
    ' &nbsp;·&nbsp; board ' + FACTS.rows + ' (' + FACTS.watchlist + ' watchlist + ' + (FACTS.rows - FACTS.watchlist) + ' below the floor)';
  var v = FACTS.validation;
  var cards = [
    [v.loo.pct, 'LOO within 3×', 'n ' + v.loo.n + ' comparators', v.loo.label],
    [v.blind.pct, 'Blind within 3×', 'n ' + v.blind.n + ' × 20 splits', v.blind.label],
    [v.wf.pct, 'Walk-fwd within 3×', 'n ' + v.wf.n + ' held out', v.wf.label],
  ];
  $('proof').innerHTML = cards.map(function (c) {
    return '<div class="card"><div class="pct">' + c[0] + '</div><div class="lbl">' + c[1] +
      '</div><div class="n">' + c[2] + '</div><div class="m">' + esc(c[3]) + '</div></div>';
  }).join('');
  $('foot-model').textContent = 'line 10^(' + META.line.a + ' + ' + META.line.b + ' × log10 TVL), blended 9:1 with TVL × ' +
    META.medRatio + ' · band ×' + META.bandLow + ' to ×' + META.bandHigh;

  // ---- model arithmetic, printed from the row's own terms (written by main.ts) ----
  function arithmetic(r) {
    return {
      line: r.tm[0] * 1000,
      blend: r.tm[1] * 1000,
      cat: r.tm[2],
      chain: r.tm[3],
      growth: r.tm[4],
      age: r.tm[5],
    };
  }

  function farmSteps(r) {
    var gross = r.e + META.costs.total;
    var chain = META.chains[r.x];
    return [
      'Size the ticket at $10,000: that is the qualifying top-tier deposit for ' + r.n + ', capped so no single wallet carries the position alone. (0.5h)',
      'Fund one wallet on ' + chain + ' with $10,000 in stablecoins: bridging or swapping costs about $9 of gas, so budget $15 before the first deposit. (0.5h)',
      'Enter ' + r.n + ' in one transaction: approve plus deposit is roughly $12 of gas at 30 gwei, and the position starts earning from the next block. (0.5h)',
      'Hold the position for the 90 days most programs run: the yield you give up on $10,000 is $125 at a 5% stablecoin rate, and it is a real cost of the ticket. (1.0h)',
      'Record the position weekly across the 90 days, about 2.0 hours in all: check the point accrual against the program\u2019s published rate, and photograph the dashboard in case the claim page disagrees later. (2.0h)',
      'Farm the side pools the program weights, but no more than 10% of the ticket: rebalancing inside the same position needs no new approval, so it costs hours, not gas. (1.0h)',
      'Claim on the announced day: set aside $14 of gas and 0.5 hours, and never claim from a contract address you did not read on the protocol\u2019s own page. (0.5h)',
      'Exit after the claim: withdraw and unwind costs the $15 exit fee, 0.15% of the ticket, and it is the step most farmers forget to budget. (1.0h)',
      'Book the result: gross ' + usd(gross) + ' at the low band, costs $335, net ' + usd(r.e) + ' over 8.0 hours is ' + usd(r.r) + '/hour, at ' + r.o.toFixed(1) + '% odds against ' + r.b.toFixed(1) + '% needed. (1.0h)',
    ];
  }

  function rowHtml(r) {
    return '<tr><td class="num">' + r.k + '</td>' +
      '<td class="name">' + esc(r.n) + '<small>' + esc(META.cats[r.c]) + ' · ' + esc(META.chains[r.x]) + '</small></td>' +
      '<td class="num"><span class="big">' + usdK(r.v) + '</span><span class="band">' + usdK(r.w) + ' to ' + usdK(r.u) + '</span></td>' +
      '<td class="num">' + r.o.toFixed(1) + '%</td>' +
      '<td class="num' + (r.b > r.o ? ' neg' : '') + '">' + r.b.toFixed(1) + '%</td>' +
      '<td class="num' + (r.e < 0 ? ' neg' : ' pos') + '">' + usd(r.e) + '</td>' +
      '<td class="num">' + usd(r.r) + '</td>' +
      '<td><span class="pill ' + r.g + '">' + tierName(r.g) + '</span></td>' +
      '<td class="num"><a href="#/p/' + r.k + '">9 steps</a></td></tr>';
  }

  function tableHtml(rows) {
    rows = sortRows(rows);
    return '<table><thead><tr><th class="num">#</th><th>Protocol</th><th class="num" data-k="v">Launch value (band)' + sortMark('v') + '</th>' +
      '<th class="num" data-k="o">Odds' + sortMark('o') + '</th><th class="num" data-k="b">Needed' + sortMark('b') + '</th><th class="num" data-k="e">Net' + sortMark('e') + '</th><th class="num" data-k="r">$/hr' + sortMark('r') + '</th><th>Tier</th><th class="num">Plan</th></tr></thead><tbody>' +
      rows.map(rowHtml).join('') + '</tbody></table>';
  }

  function renderBoard() {
    var q = ($('q').value || '').toLowerCase();
    var rows = ROWS.filter(function (r) {
      if (!q) return true;
      return (r.n + ' ' + META.cats[r.c] + ' ' + META.chains[r.x]).toLowerCase().indexOf(q) >= 0;
    });
    $('count').textContent = rows.length + ' rows';
    $('view').innerHTML =
      '<p class="lede">Ranked by <b>what the launch would be worth</b> — the line fitted on the snapshot\u2019s own traded protocols. ' +
      'The till beside it sizes your share: a $10,000 ticket, grossed at the band\u2019s low end from a 12% user pool split among the 500 most active farmers, ' +
      'less gas, the yield you give up, the exit and 8.0 hours at $20/hour. A tier is a decision, not a mood.</p>' +
      tableHtml(rows);
  }

  function renderTier(kind) {
    var rows = kind === 'Watchlist'
      ? ROWS.filter(function (r) { return r.t >= 50000000; })
      : ROWS.filter(function (r) { return tierName(r.g) === kind; });
    var q = ($('q').value || '').toLowerCase();
    if (q) rows = rows.filter(function (r) {
      return (r.n + ' ' + META.cats[r.c] + ' ' + META.chains[r.x]).toLowerCase().indexOf(q) >= 0;
    });
    $('count').textContent = rows.length + ' rows';
    var t = FACTS.tiers;
    var head = '';
    if (kind === 'Worth') {
      head = '<div class="sumrow">' +
        '<div class="sum"><div class="v">' + t.worth + '</div><div class="k">Worth rows</div></div>' +
        '<div class="sum"><div class="v">' + t.worthMedianOdds.toFixed(1) + '%</div><div class="k">Median launch odds</div></div>' +
        '<div class="sum"><div class="v">' + usdK(Math.round(t.worthImplied / 1000)) + '</div><div class="k">Total implied value</div></div>' +
        '<div class="sum"><div class="v">' + usd(Math.round(t.worthMedianNet)) + '</div><div class="k">Median net cash</div></div></div>' +
        '<p class="note">These are the rows where a ticket pays for its own hours. The top of the board is this list\u2019s first rows on purpose: ' +
        'a giant protocol\u2019s launch is worth a lot, and a top-500 farmer\u2019s share of its user pool is worth more than the ticket costs.</p>';
    } else if (kind === 'Watchlist') {
      head = '<p class="note">The 40 protocols on the snapshot\u2019s watchlist: at or above the $50M floor, no token recorded, not a versioned, wrapped, staked or bridged product of one that trades.</p>';
    } else {
      head = '<p class="note">' + kind + ' rows: ' + (kind === 'Marginal' ? 'the launch pays something, but not enough per hour or not often enough to clear the break-even with margin.' : 'the break-even is more than double the odds, or the net is negative — the ticket does not pay for itself.') + '</p>';
    }
    var formula = '<div class="formula"><b>Model.</b> launch value = blend of 10^(' + META.line.a + ' + ' + META.line.b +
      ' × log10 TVL) and TVL × ' + META.medRatio + ' (9:1), band = value × ' + META.bandLow + ' to ×' + META.bandHigh +
      ', moved by the row\u2019s category, chain, 7-day growth and time without a token.<br>' +
      '<b>Till.</b> ticket = $10,000; gross = 12% user pool × 1/500 × band-low value; costs = $35 gas + $125 yield given up + $15 exit + 8.0h at $20/hour = $335.<br>' +
      '<b>Tier.</b> Worth = net above zero, at least $100/hour and odds above 1.2× the break-even; Marginal = net above zero but one of those fails; Skip = the break-even is more than double the odds, or the net is negative.</div>';
    $('view').innerHTML = head + formula + tableHtml(rows);
  }

  function renderDetail(rank) {
    var r = null;
    for (var i = 0; i < ROWS.length; i++) if (ROWS[i].k === rank) { r = ROWS[i]; break; }
    if (!r) { $('view').innerHTML = '<p class="lede">No protocol at rank ' + rank + '.</p>'; return; }
    $('count').textContent = '1 protocol';
    var a = arithmetic(r);
    var gross = r.e + META.costs.total;
    var scale = 33;
    var verdict = tierName(r.g) + ' — odds ' + r.o.toFixed(1) + '% against ' + r.b.toFixed(1) + '% needed, ' +
      usd(r.e) + ' net, ' + usd(r.r) + '/hour.';
    var steps = farmSteps(r);
    $('view').innerHTML =
      '<div class="detail"><div class="detail-head"><div><h2>' + esc(r.n) + '</h2>' +
      '<div class="meta">#' + r.k + ' · ' + esc(META.cats[r.c]) + ' · ' + esc(META.chains[r.x]) + ' · TVL ' + usd(r.t) +
      ' · ' + (r.t >= 50000000 ? 'watchlist' : 'below the floor') + '</div></div>' +
      '<div class="val"><div class="big">' + usdK(r.v) + '</div><div class="band">launch value · band ' + usdK(r.w) + ' to ' + usdK(r.u) + '</div></div></div>' +
      '<div class="detail-body"><div class="till"><table><tbody>' +
      '<tr><td>ticket (qualifying deposit)</td><td>$10,000</td></tr>' +
      '<tr><td>gross at band low</td><td>' + usd(gross) + '</td></tr>' +
      '<tr><td>gas, approve to exit</td><td>-$35</td></tr>' +
      '<tr><td>yield given up, 0.25y</td><td>-$125</td></tr>' +
      '<tr><td>exit fee</td><td>-$15</td></tr>' +
      '<tr><td>time, 8.0h at $20</td><td>-$160</td></tr>' +
      '<tr class="total"><td>net cash</td><td>' + usd(r.e) + '</td></tr>' +
      '<tr class="total"><td>per hour</td><td>' + usd(r.r) + '</td></tr>' +
      '</tbody></table></div>' +
      '<div class="math"><h3>Where the number comes from</h3>' +
      '<div class="line">Line&nbsp;&nbsp;&nbsp; 10^(' + META.line.a + ' + ' + META.line.b + ' × log10 TVL) = <b>' + usdK(Math.round(a.line / 1000)) + '</b></div>' +
      '<div class="line">Blend&nbsp;&nbsp; 9 line + 1 flat (TVL × ' + META.medRatio + ') = <b>' + usdK(Math.round(a.blend / 1000)) + '</b></div>' +
      '<div class="line">Category ×' + a.cat.toFixed(2) + '&nbsp;&nbsp;Chain ×' + a.chain.toFixed(2) + '&nbsp;&nbsp;Growth ×' + a.growth.toFixed(2) + '&nbsp;&nbsp;Record ×' + a.age.toFixed(2) + '</div>' +
      '<div class="line">Value&nbsp;&nbsp; ' + usdK(r.v) + ' · band ' + usdK(r.w) + ' to ' + usdK(r.u) + '</div>' +
      '<div class="oddsbar"><i style="width:' + Math.min(100, r.o / scale * 100) + '%"></i><em style="left:' + Math.min(100, r.b / scale * 100) + '%"></em></div>' +
      '<div class="odds-lab"><span>odds ' + r.o.toFixed(1) + '%</span><span>break-even ' + r.b.toFixed(1) + '%</span><span>0 – ' + scale + '%</span></div>' +
      '<p class="verdict">Verdict <b>' + verdict + '</b></p>' +
      '</div></div>' +
      '<div class="plan"><h3>The farm plan — nine steps, each with its cost and its hours</h3><div class="steps">' +
      steps.map(function (s, i) { return '<div class="step"><span class="no">' + (i + 1) + '</span><span>' + esc(s) + '</span></div>'; }).join('') +
      '</div></div></div>';
  }

  function route() {
    var h = location.hash || '#/';
    var tabs = document.querySelectorAll('#tabs a');
    for (var i = 0; i < tabs.length; i++) tabs[i].classList.remove('on');
    var m = h.match(/^#\/p\/(\d+)$/);
    if (m) { renderDetail(parseInt(m[1], 10)); return; }
    var t = h.match(/^#\/t\/(.+)$/);
    var kind = t ? decodeURIComponent(t[1]) : 'board';
    for (var j = 0; j < tabs.length; j++) {
      if (tabs[j].getAttribute('data-nav') === kind) tabs[j].classList.add('on');
    }
    if (kind === 'board') renderBoard();
    else renderTier(kind);
  }
  // Clicking a sortable column head cycles desc -> asc -> rank order, in every view.
  $('view').addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('th[data-k]') : null;
    if (!t) return;
    var k = t.getAttribute('data-k');
    if (sortKey === k) { if (sortDir < 0) sortDir = 1; else { sortKey = null; sortDir = -1; } }
    else { sortKey = k; sortDir = -1; }
    route();
  });
  window.addEventListener('hashchange', route);
  $('q').addEventListener('input', route);
  route();
})();
