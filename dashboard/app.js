// Token Radar's dashboard. It reads window.RADAR (written beside dashboard/ by main.ts) and renders
// four views: the ranked board, a detail page for every protocol, the comparables the model learned
// from, and the method page that states the model in full. No network: every byte it shows is in
// data.js. The board's farm plans and figures are the very ones board.json carries; this page only
// formats them.
(function () {
  'use strict';

  var DATA = window.RADAR;
  var view = document.getElementById('view');
  if (!DATA || !view) return;

  var state = { q: '', category: 'all', chain: 'all', tier: 'all', sort: 'rank', dir: 1 };

  var usdFmt = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usdFmt.format(n);
  }
  function fmtFull(n) { return n === null || n === undefined ? 'n/a' : usdFmt.format(n); }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function fmtMult(n) { return n === null || n === undefined ? 'n/a' : n.toFixed(2) + 'x'; }
  function fmtFactor(n) { return 'x' + n.toFixed(3); }

  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  // ---------- shared chrome

  document.getElementById('top-meta').textContent =
    'snapshot ' + DATA.as_of + ' · ' + DATA.universe_size + ' protocols · model ' + DATA.model_version;
  document.getElementById('foot').textContent =
    'Token Radar · model ' + DATA.model_version + ' · Data: the sealed DefiLlama protocol snapshot of ' + DATA.as_of +
    ' (' + DATA.universe_size + ' protocols at $5M TVL or more). Implied value is a model estimate built only from that ' +
    'snapshot\'s figures; it is not a price, a forecast or a promise that a token will launch.';

  function setNav(name) {
    var links = document.querySelectorAll('.tabs a');
    for (var i = 0; i < links.length; i++) {
      if (links[i].getAttribute('data-nav') === name) links[i].setAttribute('aria-current', 'page');
      else links[i].removeAttribute('aria-current');
    }
  }

  // ---------- board

  function filteredRows() {
    var q = state.q.trim().toLowerCase();
    return DATA.rows.filter(function (r) {
      if (state.tier !== 'all' && r.tier !== state.tier) return false;
      if (state.category !== 'all' && (r.category || 'Uncategorised') !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (!q) return true;
      var hay = [r.name, r.slug, r.category || '', (r.chains || []).join(' ')].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }
  function sortedRows(list) {
    var key = state.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (key === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (key === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (key === 'growth') { av = a.change_7d === null ? -Infinity : a.change_7d; bv = b.change_7d === null ? -Infinity : b.change_7d; }
      else if (key === 'age') { av = a.age_days === null ? Infinity : a.age_days; bv = b.age_days === null ? Infinity : b.age_days; }
      else if (key === 'multiple') { av = a.category_multiple; bv = b.category_multiple; }
      else if (key === 'confidence') { av = a.confidence; bv = b.confidence; }
      else if (key === 'implied') { av = a.implied_value_usd; bv = b.implied_value_usd; }
      else { av = a.rank; bv = b.rank; }
      if (av < bv) return -state.dir;
      if (av > bv) return state.dir;
      return a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0;
    });
  }
  function sortHeader(key, label, numeric) {
    var mark = state.sort === key ? (state.dir < 0 ? ' v' : ' ^') : '';
    return el('th', numeric ? { scope: 'col', class: 'num' } : { scope: 'col' },
      el('button', {
        type: 'button',
        onclick: function () {
          if (state.sort === key) state.dir = -state.dir;
          else { state.sort = key; state.dir = key === 'name' || key === 'rank' ? 1 : -1; }
          renderBoard();
        }
      }, label + mark));
  }

  function boardView() {
    setNav('board');
    var frag = document.createDocumentFragment();
    var totalImplied = DATA.rows.reduce(function (n, r) { return n + r.implied_value_usd; }, 0);
    frag.appendChild(el('section', { class: 'lede' },
      el('div', { class: 'intro' },
        el('h1', null, DATA.board_size + ' pre-token protocols, ranked by ', el('span', { class: 'hl', text: 'implied value' })),
        el('p', { text: 'Every protocol in the snapshot with no token on record, screened the way the watchlist itself is drawn: not a wrapped, staked or bridged product, not a versioned pool, not an exchange. The ' + DATA.watchlist_size + ' watchlist protocols are the floor; the radar adds ' + DATA.extended_size + ' more below and beside it. Each row shows its arithmetic; each protocol page shows its farm plan.' })
      ),
      el('div', { class: 'facts' },
        el('div', { class: 'fact' }, el('span', { text: 'Watchlist covered' }), el('b', { text: DATA.watchlist_size + ' / ' + DATA.watchlist_size })),
        el('div', { class: 'fact' }, el('span', { text: 'Board rows' }), el('b', { text: String(DATA.board_size) })),
        el('div', { class: 'fact' }, el('span', { text: 'Combined implied' }), el('b', { text: fmtUsd(totalImplied) })),
        el('div', { class: 'fact' }, el('span', { text: 'Global multiple' }), el('b', { text: fmtMult(DATA.global_multiple) }))
      )
    ));

    var movers = DATA.rows.filter(function (r) { return r.change_7d !== null; })
      .slice().sort(function (a, b) { return b.change_7d - a.change_7d || a.rank - b.rank; }).slice(0, 5);
    if (movers.length > 0) {
      frag.appendChild(el('div', { class: 'movers' },
        el('span', { class: 'movers-lab', text: 'Top 7d movers' }),
        movers.map(function (r) {
          return el('a', { class: 'mover', href: '#/p/' + r.slug },
            el('b', { text: r.name }),
            el('span', { class: 'num pos', text: fmtPct(r.change_7d) }));
        })
      ));
    }

    var categories = Array.from(new Set(DATA.rows.map(function (r) { return r.category || 'Uncategorised'; }))).sort();
    var chains = Array.from(new Set(DATA.rows.flatMap(function (r) { return r.chains || []; }))).sort();
    var search = el('input', { type: 'search', placeholder: 'Name, slug, category, chain', value: state.q, 'aria-label': 'Search the board' });
    search.addEventListener('input', function () { state.q = search.value; renderBoardBody(); });
    function select(id, label, values, current, onchange) {
      var s = el('select', { id: id, 'aria-label': label },
        el('option', { value: 'all', text: label + ': all' }),
        values.map(function (v) { return el('option', { value: v, text: v, selected: v === current ? 'selected' : null }); })
      );
      s.addEventListener('change', function () { onchange(s.value); renderBoardBody(); });
      return s;
    }
    var controls = el('div', { class: 'controls' },
      el('div', { class: 'field' }, el('label', { for: 'q', text: 'Search' }), search),
      el('div', { class: 'field' }, el('span', { class: 'lab', text: 'Category' }),
        select('f-cat', 'Category', categories, state.category, function (v) { state.category = v; })),
      el('div', { class: 'field' }, el('span', { class: 'lab', text: 'Chain' }),
        select('f-chain', 'Chain', chains, state.chain, function (v) { state.chain = v; })),
      el('div', { class: 'field' }, el('span', { class: 'lab', text: 'Tier' }),
        select('f-tier', 'Tier', ['watchlist', 'extended'], state.tier, function (v) { state.tier = v; })),
      el('span', { class: 'count', id: 'row-count' })
    );
    search.id = 'q';
    frag.appendChild(controls);
    var bodyHost = el('div', { id: 'board-body' });
    frag.appendChild(bodyHost);
    clear(view);
    view.appendChild(frag);
    renderBoardBody();
  }

  function renderBoardBody() {
    var host = document.getElementById('board-body');
    if (!host) return;
    var list = sortedRows(filteredRows());
    var counter = document.getElementById('row-count');
    if (counter) counter.textContent = list.length + ' of ' + DATA.board_size + ' rows';
    clear(host);
    if (list.length === 0) {
      host.appendChild(el('div', { class: 'panel' }, el('div', { class: 'empty' },
        el('p', { text: 'No protocol matches that filter. Clear the search or widen the tier to see the board again.' }))));
      return;
    }
    var max = Math.max.apply(null, list.map(function (r) { return r.implied_value_usd; })) || 1;
    var tbody = el('tbody');
    list.forEach(function (r) {
      var gClass = r.change_7d === null ? '' : r.change_7d >= 0 ? 'pos' : 'neg';
      var tr = el('tr', {
        tabindex: '0',
        onclick: function () { window.location.hash = '#/p/' + r.slug; },
        onkeydown: function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); window.location.hash = '#/p/' + r.slug; } }
      },
        el('td', { class: 'num rank', text: String(r.rank) }),
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Uncategorised') + ' · ' + (r.chains && r.chains.length ? r.chains.slice(0, 3).join(', ') + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '') : 'no chain on record') })
        )),
        el('td', null, r.tier === 'watchlist'
          ? el('span', { class: 'chip watch', text: 'WATCHLIST' })
          : el('span', { class: 'chip ext', text: 'extended' })),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + gClass, text: fmtPct(r.change_7d) }),
        el('td', { class: 'num', text: fmtAge(r.age_days) }),
        el('td', { class: 'num', text: fmtMult(r.category_multiple) }),
        el('td', null, el('span', { class: 'conf ' + r.confidence_label }, el('i'), document.createTextNode(String(r.confidence)))),
        el('td', { class: 'num' }, el('div', { class: 'implied' },
          el('span', { class: 'bar', 'aria-hidden': 'true' }, el('i', { style: 'width:' + Math.max(3, Math.round((r.implied_value_usd / max) * 100)) + '%' })),
          el('span', { class: 'num', text: fmtUsd(r.implied_value_usd) })
        ))
      );
      tbody.appendChild(tr);
    });
    host.appendChild(el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { text: 'Pre-token protocols, strongest implied value first. Select any row for its model breakdown and farm plan.' }),
          el('thead', null, el('tr', null,
            sortHeader('rank', '#', true),
            sortHeader('name', 'Protocol'),
            el('th', { scope: 'col', text: 'Tier' }),
            sortHeader('tvl', 'TVL', true),
            sortHeader('growth', '7d', true),
            sortHeader('age', 'Age', true),
            sortHeader('multiple', 'Cat x', true),
            sortHeader('confidence', 'Conf'),
            sortHeader('implied', 'Implied value', true)
          )),
          tbody
        )
      )
    ));
  }
  function renderBoard() { renderBoardBody(); }

  // ---------- detail

  function stat(label, value) {
    return el('div', { class: 'stat' }, el('span', { text: label }), el('b', { text: value }));
  }
  function eqRow(op, label, value) {
    return el('tr', null,
      el('td', { class: 'op', text: op }),
      el('td', { text: label }),
      el('td', { class: 'val', text: value }));
  }
  function detailView(slug) {
    var row = null;
    DATA.rows.forEach(function (r) { if (r.slug === slug) row = r; });
    if (!row) { window.location.hash = '#/'; return; }
    setNav('board');
    var frag = document.createDocumentFragment();
    frag.appendChild(el('p', null, el('a', { class: 'back', href: '#/', text: '< back to the board' })));
    frag.appendChild(el('div', { class: 'detail-head' },
      el('h1', { text: row.name }),
      el('p', { class: 'sub', text: 'Rank ' + row.rank + ' of ' + DATA.board_size + ' · ' + (row.category || 'Uncategorised') + ' · ' + (row.chains && row.chains.length ? row.chains.join(', ') : 'no chain on record') }),
      el('div', { class: 'chips' },
        row.tier === 'watchlist' ? el('span', { class: 'chip watch', text: 'WATCHLIST' }) : el('span', { class: 'chip ext', text: 'EXTENDED TIER' }),
        el('span', { class: 'chip', text: 'no token on record' }),
        el('span', { class: 'chip', text: 'confidence ' + row.confidence + ' (' + row.confidence_label + ')' }),
        el('span', { class: 'chip', text: 'listed ' + (row.listed_at || 'date unknown') })
      )
    ));
    var base = row.tvl_usd * row.category_multiple;
    var afterMom = base * row.momentum_multiplier;
    var afterMat = afterMom * row.maturity_multiplier;
    var grid = el('div', { class: 'grid' });
    grid.appendChild(el('section', { class: 'card' },
      el('h2', { text: 'The protocol' }),
      el('div', { class: 'stats' },
        stat('TVL', fmtFull(row.tvl_usd)),
        stat('Implied value', fmtFull(row.implied_value_usd)),
        stat('Implied range (peer band)', fmtUsd(row.implied_low_usd) + ' – ' + fmtUsd(row.implied_high_usd)),
        stat('7d TVL change', fmtPct(row.change_7d)),
        stat('Age with no token', fmtAge(row.age_days)),
        stat('Chains', String((row.chains || []).length)),
        stat('Category peers priced', String(row.category_peers))
      ),
      el('p', { class: 'note', text: 'Figures are the snapshot\'s, taken ' + DATA.as_of + '. "No token on record" is the snapshot\'s statement: no market cap, no CoinGecko id and no ticker are recorded for this protocol.' })
    ));
    grid.appendChild(el('section', { class: 'card' },
      el('h2', { text: 'How this value is built' }),
      el('table', { class: 'eq' },
        eqRow('', 'TVL', fmtFull(row.tvl_usd)),
        eqRow('x', (row.category || 'Category') + ' multiple (median of ' + row.category_peers + ' token peers, shrunk)', fmtFactor(row.category_multiple)),
        eqRow('=', 'Base value', fmtFull(Math.round(base))),
        eqRow('x', 'Momentum, 7d change ' + fmtPct(row.change_7d), fmtFactor(row.momentum_multiplier)),
        eqRow('x', 'Maturity, ' + fmtAge(row.age_days) + ' with no token', fmtFactor(row.maturity_multiplier)),
        eqRow('x', 'Breadth, ' + (row.chains || []).length + ' chain(s)', fmtFactor(row.breadth_multiplier)),
        el('tr', { class: 'total' }, el('td', { class: 'op', text: '=' }), el('td', { text: 'Implied value' }), el('td', { class: 'val', text: fmtFull(row.implied_value_usd) })),
        eqRow('', 'Range at the peer band (p25 to p75 multiples, same factors)', fmtFull(row.implied_low_usd) + ' – ' + fmtFull(row.implied_high_usd))
      ),
      el('p', { class: 'note', text: 'The same function scores every row; the Method page states it in full. Intermediate products are rounded here for display; the board value is rounded once, at the end. The range is not a confidence interval: it re-prices this protocol\'s TVL at the multiples its category\'s tokens actually trade at, middle half of them, so its width is the peers\' disagreement, shown rather than hidden.' })
    ));
    frag.appendChild(grid);
    var grid2 = el('div', { class: 'grid' });
    grid2.style.marginTop = '14px';
    var steps = row.farm_steps.map(function (s) {
      var at = s.indexOf(' Cost: ');
      var action = at >= 0 ? s.slice(0, at) : s;
      var tail = at >= 0 ? s.slice(at + 1) : '';
      return el('li', null, document.createTextNode(action), tail ? el('span', { class: 'cost', text: tail }) : null);
    });
    grid2.appendChild(el('section', { class: 'card' },
      el('h2', { text: 'Farm plan' }),
      el('ol', { class: 'steps' }, steps)
    ));
    var side = el('div');
    side.appendChild(el('section', { class: 'card risk' },
      el('h2', { text: 'Risks and notes' }),
      el('p', { text: row.risk })
    ));
    var peers = DATA.rows.filter(function (r) { return r.category === row.category && r.slug !== row.slug; }).slice(0, 5);
    if (peers.length > 0) {
      var peerCard = el('section', { class: 'card' });
      peerCard.style.marginTop = '14px';
      peerCard.appendChild(el('h2', { text: 'Also on the board in ' + (row.category || 'this category') }));
      peerCard.appendChild(el('div', { class: 'peers' }, peers.map(function (pr) {
        return el('a', { href: '#/p/' + pr.slug },
          el('span', { text: '#' + pr.rank + ' ' + pr.name }),
          el('span', { class: 'num', text: fmtUsd(pr.implied_value_usd) }));
      })));
      side.appendChild(peerCard);
    }
    grid2.appendChild(side);
    frag.appendChild(grid2);
    clear(view);
    view.appendChild(frag);
    window.scrollTo(0, 0);
  }

  // ---------- comparables

  function liveView() {
    setNav('live');
    var frag = document.createDocumentFragment();
    frag.appendChild(el('section', { class: 'lede' },
      el('div', { class: 'intro' },
        el('h1', null, 'The ', el('span', { class: 'hl', text: 'comparables' }), ': tokens that already trade'),
        el('p', { text: 'These protocols are not on the board: their tokens exist, so their market caps are facts, not models. They are the evidence the board\'s multiples are built from. Across all ' + DATA.categories.reduce(function (n, c) { return n + c.peers; }, 0) + ' token-bearing protocols in the snapshot, the median market cap is ' + fmtMult(DATA.global_multiple) + ' of TVL.' })
      )
    ));
    var tbody = el('tbody');
    DATA.live.forEach(function (r) {
      tbody.appendChild(el('tr', { style: 'cursor:default' },
        el('td', null, el('div', { class: 'name' },
          el('b', { text: r.name }),
          el('span', { class: 'sub', text: (r.category || 'Uncategorised') + ' · ' + (r.chains && r.chains.length ? r.chains.slice(0, 3).join(', ') : 'no chain on record') })
        )),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
        el('td', { class: 'num', text: fmtMult(r.multiple) }),
        el('td', { class: 'num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg'), text: fmtPct(r.change_7d) }),
        el('td', null, el('span', { class: 'chip', text: 'already trades' }))
      ));
    });
    frag.appendChild(el('div', { class: 'panel' },
      el('div', { class: 'table-wrap' },
        el('table', null,
          el('caption', { text: 'The largest token-bearing protocols by market cap. A pre-token protocol in the same category is priced off this evidence, never off a name picked by hand.' }),
          el('thead', null, el('tr', null,
            el('th', { scope: 'col', text: 'Protocol' }),
            el('th', { scope: 'col', class: 'num', text: 'TVL' }),
            el('th', { scope: 'col', class: 'num', text: 'Market cap' }),
            el('th', { scope: 'col', class: 'num', text: 'Mcap / TVL' }),
            el('th', { scope: 'col', class: 'num', text: '7d' }),
            el('th', { scope: 'col', text: 'Token' })
          )),
          tbody
        )
      )
    ));
    clear(view);
    view.appendChild(frag);
  }

  // ---------- method

  function methodView() {
    setNav('method');
    var m = DATA.model;
    var frag = document.createDocumentFragment();
    var prose = el('div', { class: 'prose' });
    prose.appendChild(el('h1', { text: 'How the radar works' }));
    prose.appendChild(el('p', { text: 'The board answers one question: which protocol that has no token yet is worth a farmer\'s time next, and what should they do about it? Everything on it is derived from one sealed snapshot of the DefiLlama protocol index, taken ' + DATA.as_of + ', carrying ' + DATA.universe_size + ' protocols at $5M of TVL or more. No outside price, no hand-kept list and no protocol name is an input.' }));
    prose.appendChild(el('h2', { text: 'Who is on the board' }));
    prose.appendChild(el('p', { text: 'A protocol is pre-token when the snapshot records no token for it: no market cap, no CoinGecko id, no ticker. The board then applies the same screen the snapshot\'s own watchlist is drawn with: the name must not end in a version marker (a versioned deployment is a pool of another protocol), the category must not be a bridge, a staking or restaking product or an exchange, and the name must carry no whole word "wrapped", "staked" or "staking" and begin with no exchange\'s name. Every watchlist protocol is on the board (the watchlist tier); every other protocol that passes the screen is on it too (the extended tier), at any TVL the snapshot carries. One honest gap: DefiLlama also excludes products of a parent protocol, and the snapshot does not carry the parent field, so an extended row can be a product whose parent the snapshot cannot show. Extended rows say so in their risk notes. Protocols whose token already trades are never ranked: they are set aside as the comparables, below.' }));
    prose.appendChild(el('h2', { text: 'The value model' }));
    prose.appendChild(el('div', { class: 'formula', text: 'implied = TVL x category multiple x momentum x maturity x breadth' }));
    var kv = el('table', { class: 'kv' },
      el('tr', null, el('th', { text: 'Term' }), el('th', { text: 'Definition' }), el('th', { text: 'Range' })),
      el('tr', null, el('td', { text: 'Category multiple' }), el('td', { text: 'The median market-cap / TVL of the category\'s token-bearing protocols. Each peer ratio is first winsorised into [' + m.winsor_low + ', ' + m.winsor_high + '] so one bad print cannot move it; the median is then shrunk toward the global median (' + fmtMult(DATA.global_multiple) + ') with weight n / (n + ' + m.shrink_k + '), so a category priced by two peers borrows most of the market\'s average, and clamped into [' + m.multiple_min + ', ' + m.multiple_max + ']. A category with no token peers uses the global median.' }), el('td', { class: 'num', text: m.multiple_min + ' to ' + m.multiple_max })),
      el('tr', null, el('td', { text: 'Momentum' }), el('td', { text: '1 + clamp(7d TVL change, ' + m.momentum_floor + '%, +' + m.momentum_cap + '%) x ' + m.momentum_weight + '. A protocol shrinking fast is marked down; one growing is marked up, by at most a third. A missing change reads as zero.' }), el('td', { class: 'num', text: 'x0.825 to x1.350' })),
      el('tr', null, el('td', { text: 'Maturity' }), el('td', { text: m.maturity_floor + ' + ' + m.maturity_range + ' x min(age, ' + m.maturity_days + ' days) / ' + m.maturity_days + ', where age is the time since DefiLlama first listed the protocol: time already run with no token is evidence of a working product. An unlisted age reads the snapshot\'s median age (' + DATA.median_age_days + ' days).' }), el('td', { class: 'num', text: 'x0.750 to x1.200' })),
      el('tr', null, el('td', { text: 'Breadth' }), el('td', { text: '1 + ' + m.breadth_per_chain + ' per extra chain, capped at ' + m.breadth_max_chains + ' extra chains. Reach across chains is worth something at a launch; it is kept small on purpose.' }), el('td', { class: 'num', text: 'x1.000 to x1.160' }))
    );
    prose.appendChild(kv);
    prose.appendChild(el('p', { text: 'Confidence (0 to 100) is a data-quality score, never a probability: 40 points for being scored at all, up to 30 for the number of token peers that priced the category, up to 15 for the protocol\'s size, and the rest for the snapshot carrying its growth and its listing date. A low-confidence row is a row priced off thin evidence, and the board shows the score rather than hiding it.' }));
    prose.appendChild(el('p', { text: 'Every row also carries a range. The headline value prices the protocol at its category\'s median peer multiple; the range re-prices the same TVL, with the same momentum, maturity and breadth factors, at the category\'s p25 and p75 peer multiples, each shrunk toward the global p25 and p75 with the same weight and clamped into the same [' + m.multiple_min + ', ' + m.multiple_max + ']. It is the middle half of what the sector\'s tokens actually trade at: a narrow range means the peers agree about the sector, a wide one means they do not, and either way the disagreement is printed next to the value instead of being averaged away.' }));
    prose.appendChild(el('h2', { text: 'The multiples, category by category' }));
    prose.appendChild(el('p', { class: 'muted', text: 'Every category the snapshot prices, with the peer count behind it. This table is computed from the snapshot at run time; nothing in it is typed by hand.' }));
    var catBody = el('tbody');
    DATA.categories.forEach(function (c) {
      catBody.appendChild(el('tr', null,
        el('td', { text: c.category }),
        el('td', { class: 'num', text: String(c.peers) }),
        el('td', { class: 'num', text: fmtMult(c.median_multiple) }),
        el('td', { class: 'num', text: fmtMult(c.used_multiple) }),
        el('td', { class: 'num', text: fmtMult(c.p25_multiple) + ' – ' + fmtMult(c.p75_multiple) })
      ));
    });
    prose.appendChild(el('div', { class: 'scrollbox' },
      el('table', null,
        el('thead', null, el('tr', null,
          el('th', { text: 'Category' }), el('th', { class: 'num', text: 'Token peers' }),
          el('th', { class: 'num', text: 'Raw median' }), el('th', { class: 'num', text: 'Used (shrunk)' }),
          el('th', { class: 'num', text: 'Used band (p25–p75)' }))),
        catBody
      )
    ));
    prose.appendChild(el('h2', { text: 'Farm plans' }));
    prose.appendChild(el('p', { text: 'Each row\'s plan is generated from a playbook for its category (a DEX gets swaps and liquidity, a lending market gets a supply and one conservative borrow loop, a perps venue gets a hedged pair) filled with the protocol\'s own facts: its name, its chains, a capital size scaled to its TVL, gas money priced by the class of its main chain, and a holding window scaled to its age. Three further steps read the protocol itself rather than its category: one sets the posture from its own 7-day TVL momentum (growth is ridden, a steep slide is opened at half size), one rotates the weekly action across its chains when it runs on three or more, and one times the farm by how long it has already run with no token. Every step states what it costs and how long it takes. The plans are the same strings board.json carries; this page formats them, it does not invent its own.' }));
    prose.appendChild(el('h2', { text: 'Limits, stated plainly' }));
    var limits = el('ul');
    [
      'The snapshot is one day. TVL, growth and market caps are as of ' + DATA.as_of + '; a protocol can have launched, died or been exploited since, and the radar cannot know.',
      'A category multiple is the market\'s mood about a sector, not a valuation of any one protocol. Two protocols with the same TVL in the same category get the same base, and the factors move them only a little apart.',
      'Nothing in the snapshot says whether a protocol will ever issue a token, or to whom. The board ranks the size of the prize if one comes; the farm plans are written so the activity is real usage either way.',
      'Age is time since DefiLlama listed the protocol, not time since it launched, and 113 protocols in the snapshot carry no listing date at all.',
      'Implied values are estimates for ranking, in whole dollars, rounded once at the end. Treat the order as the signal and any single number as approximate.'
    ].forEach(function (t) { limits.appendChild(el('li', { text: t })); });
    prose.appendChild(limits);
    frag.appendChild(prose);
    clear(view);
    view.appendChild(frag);
    window.scrollTo(0, 0);
  }

  // ---------- router

  function route() {
    var hash = window.location.hash.replace(/^#/, '');
    if (hash.indexOf('/p/') === 0) detailView(decodeURIComponent(hash.slice(3)));
    else if (hash === '/live') liveView();
    else if (hash === '/method') methodView();
    else boardView();
  }
  window.addEventListener('hashchange', route);
  route();
})();
