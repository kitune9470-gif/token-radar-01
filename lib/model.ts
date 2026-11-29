// The token radar's model: one sealed snapshot of the protocol universe in, one ranked board out.
//
// The board covers every slug in the snapshot's own watchlist (the floor, never a ceiling) and then
// keeps going: every other protocol in the snapshot that passes the same screen the watchlist's own
// definition describes, at any TVL the snapshot carries. Two tiers keep the two apart on the page:
// "watchlist" for the snapshot's list, "extended" for the radar's own additions.
//
// Implied value is derived from the snapshot itself, and from nothing else:
//
//   multiple   the market's own price of a TVL dollar in the protocol's category: the median
//              market-cap / TVL ratio of the category's token-bearing protocols, each ratio first
//              winsorised into [0.005, 10] so one bad print cannot move it, then shrunk toward the
//              global median with weight n / (n + 10) so a thin category borrows the market's
//              average, then clamped into [0.02, 3.0]
//   band       the same TVL and factors re-priced at the category's p25 and p75 peer ratios,
//              shrunk toward the global p25 and p75 with the same weight and clamped the same
//              way: the middle half of what the sector's tokens actually trade at, carried on
//              the dashboard's rows only (board.json keeps the v1 row shape)
//   momentum   = 1 + clamp(change_7d, -50, 100) / 100 x 0.35      (a missing change reads 0)
//   maturity   = 0.75 + 0.45 x min(age_days, 1460) / 1460         (an unknown age reads the
//              snapshot's median age: time already run with no token is evidence, not a promise)
//   breadth    = 1 + 0.02 x min(chains - 1, 8)                    (reach, kept deliberately small)
//   implied    = max(1, round(base x momentum x maturity x breadth))
//
// Confidence is a data-quality score, not a probability: how many token-bearing peers priced the
// multiple, how large the protocol is, and whether the snapshot carries its growth and its age.
//
// No protocol name is ever special-cased: one function scores every row, and the dashboard shows
// each row's arithmetic in full.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard's methodology page states them. */
export interface ModelConstants {
  winsor_low: number;
  winsor_high: number;
  shrink_k: number;
  multiple_min: number;
  multiple_max: number;
  momentum_weight: number;
  momentum_floor: number;
  momentum_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  breadth_per_chain: number;
  breadth_max_chains: number;
}

export const MODEL: ModelConstants = {
  winsor_low: 0.005,
  winsor_high: 10,
  shrink_k: 10,
  multiple_min: 0.02,
  multiple_max: 3.0,
  momentum_weight: 0.35,
  momentum_floor: -50,
  momentum_cap: 100,
  maturity_floor: 0.75,
  maturity_range: 0.45,
  maturity_days: 1460,
  breadth_per_chain: 0.02,
  breadth_max_chains: 8,
};

/** The model's version label: the dashboard names it and the board carries it. */
export const MODEL_VERSION = 'radar-3';

/** How many live-token protocols the comparables view carries, by market cap. */
export const LIVE_ROWS = 36;

/** A board row's tier: the snapshot's own watchlist, or the radar's extension of it. */
export type Tier = 'watchlist' | 'extended';

/** One category's evidence: how many token-bearing peers priced it, and the multiple they imply. */
export interface CategoryStat {
  category: string;
  peers: number;
  median_multiple: number;
  used_multiple: number;
  /** The used (shrunk, clamped) p25 peer multiple: the low edge of the category's band. */
  p25_multiple: number;
  /** The used (shrunk, clamped) p75 peer multiple: the high edge of the category's band. */
  p75_multiple: number;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  tier: Tier;
  age_days: number | null;
  implied_value_usd: number;
  model: {
    category_multiple: number;
    category_peers: number;
    momentum_multiplier: number;
    maturity_multiplier: number;
    breadth_multiplier: number;
    confidence: number;
    confidence_label: 'high' | 'medium' | 'low';
  };
  farm_steps: string[];
}

/** The dashboard's view of one row: the board row's figures, its farm plan and its risk note. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  tier: Tier;
  age_days: number | null;
  implied_value_usd: number;
  /** The implied value re-priced at the category's p25 peer multiple: the band's low edge. */
  implied_low_usd: number;
  /** The implied value re-priced at the category's p75 peer multiple: the band's high edge. */
  implied_high_usd: number;
  category_multiple: number;
  category_peers: number;
  momentum_multiplier: number;
  maturity_multiplier: number;
  breadth_multiplier: number;
  confidence: number;
  confidence_label: 'high' | 'medium' | 'low';
  farm_steps: string[];
  risk: string;
}

/** A live-token protocol: it already trades, so its market cap is a fact the model learns from. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  multiple: number | null;
}

/** Everything the dashboard needs: the board, the comparables, the categories and the model. */
export interface RadarData {
  as_of: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  global_multiple: number;
  median_age_days: number;
  universe_size: number;
  watchlist_size: number;
  board_size: number;
  extended_size: number;
  live_size: number;
  categories: CategoryStat[];
  rows: RadarRow[];
  live: LiveRow[];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** The median of a non-empty list, the list sorted first; 0 for an empty one. */
function median(values: number[]): number {
  if (values.length === 0) return 0;
  const x = [...values].sort((a, b) => a - b);
  const mid = Math.floor(x.length / 2);
  return x.length % 2 === 1 ? x[mid]! : (x[mid - 1]! + x[mid]!) / 2;
}

/**
 * The q-quantile of a non-empty list by linear interpolation between the two nearest ranks
 * (the type-7 rule): rank q x (n - 1) into the sorted list, split between its neighbours.
 * 0 for an empty list. Deterministic: one sorted order, one arithmetic path.
 */
function quantile(values: number[], q: number): number {
  if (values.length === 0) return 0;
  const x = [...values].sort((a, b) => a - b);
  if (x.length === 1) return x[0]!;
  const pos = q * (x.length - 1);
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return x[lo]!;
  const frac = pos - lo;
  return x[lo]! * (1 - frac) + x[hi]! * frac;
}

/** A whole day count from `listedAt` to `asOf`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule, as the field guide states it: a name ending in a release. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories the watchlist's definition keeps off the board: wrappers, staking products, bridges, exchanges. */
const EXCLUDED_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);

/** Exchange names a product may not begin with, per the watchlist's definition. */
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/** A whole word wrapped, staked or staking in a name marks a product of another protocol. */
const PRODUCT_WORD = /\b(wrapped|staked|staking)\b/i;

/**
 * Whether a protocol passes the screen the watchlist's own definition describes, as far as the
 * snapshot's ten fields let it be applied: pre-token, unversioned, not a wrapped, staked or bridged
 * product, not an exchange. The one clause the fields cannot carry is DefiLlama's parent record;
 * the snapshot's watchlist was drawn with it, which is why the tiers keep the two apart.
 */
export function passesScreen(p: SnapshotProtocol): boolean {
  if (!isPreToken(p)) return false;
  if (p.category !== null && EXCLUDED_CATEGORIES.has(p.category)) return false;
  if (VERSIONED.test(p.name)) return false;
  if (PRODUCT_WORD.test(p.name)) return false;
  if (EXCHANGE_PREFIXES.some((e) => p.name.startsWith(e))) return false;
  return true;
}

/** The model's evidence base: per-category multiples and the global one, from token-bearing protocols. */
export interface MultipleTable {
  global: number;
  /** The global p25 peer ratio, raw: the shrink target for every category's low band edge. */
  global_low: number;
  /** The global p75 peer ratio, raw: the shrink target for every category's high band edge. */
  global_high: number;
  byCategory: Map<string, CategoryStat>;
}

export function multipleTable(snapshot: Snapshot, model: ModelConstants = MODEL): MultipleTable {
  const winsor = (r: number): number => clamp(r, model.winsor_low, model.winsor_high);
  const all: number[] = [];
  const perCat = new Map<string, number[]>();
  for (const p of snapshot.protocols) {
    if (p.mcap_usd === null || p.tvl_usd <= 0) continue;
    const r = winsor(p.mcap_usd / p.tvl_usd);
    all.push(r);
    const c = p.category ?? 'Uncategorised';
    const list = perCat.get(c);
    if (list === undefined) perCat.set(c, [r]);
    else list.push(r);
  }
  const global = median(all);
  const globalLow = quantile(all, 0.25);
  const globalHigh = quantile(all, 0.75);
  const byCategory = new Map<string, CategoryStat>();
  for (const [category, ratios] of perCat) {
    const med = median(ratios);
    const w = ratios.length / (ratios.length + model.shrink_k);
    const used = clamp(w * med + (1 - w) * global, model.multiple_min, model.multiple_max);
    const low = clamp(w * quantile(ratios, 0.25) + (1 - w) * globalLow, model.multiple_min, model.multiple_max);
    const high = clamp(w * quantile(ratios, 0.75) + (1 - w) * globalHigh, model.multiple_min, model.multiple_max);
    byCategory.set(category, {
      category,
      peers: ratios.length,
      median_multiple: round4(med),
      used_multiple: round4(used),
      p25_multiple: round4(low),
      p75_multiple: round4(high),
    });
  }
  return { global: round4(global), global_low: round4(globalLow), global_high: round4(globalHigh), byCategory };
}

/** The three adjustment factors and the implied value one protocol gets under `model`. */
export interface Scored {
  implied: number;
  /** The implied value at the category's p25 peer multiple: never above `implied`. */
  impliedLow: number;
  /** The implied value at the category's p75 peer multiple: never below `implied`. */
  impliedHigh: number;
  multiple: number;
  peers: number;
  momentumMult: number;
  maturityMult: number;
  breadthMult: number;
  confidence: number;
  confidenceLabel: 'high' | 'medium' | 'low';
  age: number | null;
}

export function score(
  p: SnapshotProtocol,
  asOf: string,
  table: MultipleTable,
  medianAge: number,
  model: ModelConstants = MODEL,
): Scored {
  const stat = table.byCategory.get(p.category ?? 'Uncategorised');
  const multiple = stat?.used_multiple ?? table.global;
  const peers = stat?.peers ?? 0;
  const age = ageDays(asOf, p.listed_at);
  const growthPct = clamp(p.change_7d ?? 0, model.momentum_floor, model.momentum_cap);
  const momentumMult = 1 + (growthPct / 100) * model.momentum_weight;
  const ageForModel = age ?? medianAge;
  const maturityMult = model.maturity_floor + (Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days) * model.maturity_range;
  const breadthMult = 1 + model.breadth_per_chain * Math.min(Math.max(p.chains.length - 1, 0), model.breadth_max_chains);
  const implied = Math.max(1, Math.round(p.tvl_usd * multiple * momentumMult * maturityMult * breadthMult));
  const multipleLow = stat?.p25_multiple ?? table.global_low;
  const multipleHigh = stat?.p75_multiple ?? table.global_high;
  const impliedLow = Math.max(1, Math.round(p.tvl_usd * multipleLow * momentumMult * maturityMult * breadthMult));
  const impliedHigh = Math.min(100_000_000_000_000, Math.max(1, Math.round(p.tvl_usd * multipleHigh * momentumMult * maturityMult * breadthMult)));
  const tvlBand = p.tvl_usd >= 1e9 ? 15 : p.tvl_usd >= 2.5e8 ? 12 : p.tvl_usd >= 5e7 ? 9 : p.tvl_usd >= 1e7 ? 6 : 3;
  const confidence = clamp(
    Math.round(40 + Math.min(30, peers * 3) + tvlBand + (p.change_7d !== null ? 8 : 0) + (p.listed_at !== null ? 7 : 0)),
    5,
    98,
  );
  const confidenceLabel = confidence >= 75 ? 'high' : confidence >= 50 ? 'medium' : 'low';
  return { implied, impliedLow, impliedHigh, multiple, peers, momentumMult, maturityMult, breadthMult, confidence, confidenceLabel, age };
}

// ---------------------------------------------------------------- farm plans

/** A farm step before it is flattened: the action, then its cost and its time. */
interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** Gas money by the class of chain a position lives on: mainnet, a cheap chain, or anything else. */
function gasTier(chain: string): 'high' | 'low' | 'mid' {
  if (chain === 'Ethereum') return 'high';
  if (['Solana', 'Base', 'Arbitrum', 'Optimism', 'Polygon', 'BSC', 'Binance', 'Avalanche', 'Sui', 'Aptos', 'Near', 'Starknet', 'Linea', 'Scroll', 'zkSync Era', 'Mantle', 'Blast', 'Mode', 'Sonic', 'Berachain', 'Monad', 'Hyperliquid L1'].includes(chain)) return 'low';
  return 'mid';
}

const GAS_SETUP: Record<'high' | 'low' | 'mid', string> = {
  high: 'about $18 of ETH in gas across the setup transactions',
  low: 'under $1 of gas across the setup transactions',
  mid: 'about $4 of gas across the setup transactions',
};
const GAS_WEEK: Record<'high' | 'low' | 'mid', string> = {
  high: 'about $6 of gas a week',
  low: 'under $0.50 of gas a week',
  mid: 'about $2 of gas a week',
};

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 1_000_000_000) return 500;
  if (p.tvl_usd >= 250_000_000) return 250;
  if (p.tvl_usd >= 50_000_000) return 150;
  if (p.tvl_usd >= 10_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 45;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** A category's playbook: the core action, the second action, the weekly cadence and the standing risk. */
interface Playbook {
  core: (p: SnapshotProtocol, capital: number, chain: string) => string;
  second: (p: SnapshotProtocol, capital: number, chain: string) => string;
  cadence: (p: SnapshotProtocol) => string;
  risk: string;
}

const usd = (n: number): string => `$${n}`;

function playbookFor(p: SnapshotProtocol): Playbook {
  const c = p.category ?? '';
  const exact = PLAYBOOKS[c];
  if (exact !== undefined) return exact;
  const l = c.toLowerCase();
  if (l.includes('lend') || l.includes('cdp') || l.includes('collateral')) return PLAYBOOKS['Lending']!;
  if (l.includes('dex') || l.includes('swap')) return PLAYBOOKS['Dexs']!;
  if (l.includes('deriv') || l.includes('perpetual') || l.includes('option')) return PLAYBOOKS['Derivatives']!;
  if (l.includes('yield') || l.includes('farm') || l.includes('allocator') || l.includes('curator')) return PLAYBOOKS['Yield']!;
  if (l.includes('stable') || l.includes('algo')) return PLAYBOOKS['Stablecoin Issuer']!;
  if (l.includes('rwa')) return PLAYBOOKS['RWA']!;
  if (l.includes('predict')) return PLAYBOOKS['Prediction Market']!;
  if (l.includes('insur')) return PLAYBOOKS['Insurance']!;
  if (l.includes('launch')) return PLAYBOOKS['Launchpad']!;
  return PLAYBOOKS['Generic']!;
}

const PLAYBOOKS: Record<string, Playbook> = {
  Dexs: {
    core: (p, capital, chain) => `Swap about ${usd(capital)} of volume through ${p.name} on ${chain}, in four or five trades across the week rather than one block, so the wallet reads as a user and not a script.`,
    second: (p, capital, chain) => `Provide ${usd(Math.max(25, Math.round(capital / 2)))} of two-sided liquidity to ${p.name}'s busiest pool on ${chain} and leave the LP position open; concentrated ranges earn more but need the rebalancing in step 4.`,
    cadence: (p) => `Repeat a small swap on ${p.name} every week and rebalance the LP range when it drifts out; steady weekly volume is what points systems on DEXs count.`,
    risk: 'Impermanent loss on the LP position and smart-contract risk on the router; keep the LP share small next to the swap volume.',
  },
  Lending: {
    core: (p, capital, chain) => `Supply ${usd(capital)} of USDC or ETH to ${p.name} on ${chain} and leave the deposit open; supplied balances are the balance every lending points program counts first.`,
    second: (p, capital) => `Borrow against the deposit on ${p.name} at no more than 40% of its value and re-supply the borrowed asset once, a single conservative loop; set a liquidation alert well above the borrow's health limit.`,
    cadence: (p) => `Top the supply up or adjust the loop on ${p.name} once a week so the wallet shows continuing use, and never let the health factor drift near liquidation.`,
    risk: 'Liquidation if the loop is left unattended in a fast market, plus smart-contract risk on the lending pool; the single loop is the whole of the leverage.',
  },
  CDP: {
    core: (p, capital, chain) => `Deposit ${usd(capital)} of collateral into a ${p.name} vault on ${chain} and mint its stablecoin against it at under half the vault's liquidation ratio.`,
    second: (p, capital, chain) => `Park the minted stablecoin in ${p.name}'s own stability or savings pool on ${chain} when it offers one, so both sides of the position sit inside the protocol.`,
    cadence: (p) => `Check the vault's collateral ratio on ${p.name} weekly and add collateral after any sharp market drop; minted balances held over time are the usual qualifying balance.`,
    risk: 'Liquidation of the vault if collateral falls, and depeg risk on the minted stablecoin; the conservative mint ratio is what keeps both remote.',
  },
  'CDP Manager': {
    core: (p, capital, chain) => `Open a managed vault through ${p.name} on ${chain} with ${usd(capital)} of collateral and mint against it at a conservative ratio the manager can defend automatically.`,
    second: (p, capital, chain) => `Hold the minted stablecoin or park it in a savings pool the manager routes to on ${chain}, keeping the whole position inside ${p.name}'s contracts.`,
    cadence: (p) => `Review the vault on ${p.name} weekly; the manager rebalances, but the mint ratio is yours to keep conservative.`,
    risk: 'Vault liquidation in a fast fall and smart-contract risk across both the manager and the underlying CDP; automation lowers, not removes, the first.',
  },
  Derivatives: {
    core: (p, capital, chain) => `Deposit ${usd(capital)} of USDC as margin on ${p.name} (${chain}) and open one small long and one small short on its most liquid market, a hedged pair that builds volume without a directional bet.`,
    second: (p, capital) => `Trade a modest ${usd(Math.max(25, Math.round(capital / 2)))} of notional a week in small clips on ${p.name}; perps programs count consistent volume and open interest, not one large trade.`,
    cadence: (p) => `Roll or re-hedge the pair on ${p.name} weekly and watch the funding rate; close the short leg if funding turns sharply against it.`,
    risk: 'Funding payments on the hedged pair and liquidation if margin is neglected; keep leverage at the minimum the venue allows.',
  },
  Yield: {
    core: (p, capital, chain) => `Deposit ${usd(capital)} of USDC or ETH into ${p.name}'s main vault on ${chain} and keep the vault shares in the farming wallet; the shares are the position every distribution counts.`,
    second: (p, capital, chain) => `If ${p.name} offers a second vault or a boosted tier on ${chain}, split a further ${usd(Math.max(25, Math.round(capital / 2)))} into it rather than concentrating everything in one strategy.`,
    cadence: (p) => `Compound or re-deposit the yield on ${p.name} every week or two; a growing, untouched share balance is the cleanest signal of a real user.`,
    risk: 'Strategy risk inside the vault and smart-contract risk on the vault itself; a vault can trail the asset it holds, so read its recent returns before sizing up.',
  },
  'Yield Aggregator': {
    core: (p, capital, chain) => `Deposit ${usd(capital)} into ${p.name}'s flagship vault on ${chain} and hold the shares; aggregators count share balances held across their own snapshots.`,
    second: (p, capital, chain) => `Move a further ${usd(Math.max(25, Math.round(capital / 2)))} into a second ${p.name} vault on ${chain} with a different strategy, so the wallet is not riding on one pool.`,
    cadence: (p) => `Check ${p.name}'s vault allocation weekly and compound the yield back in; leave the principal untouched between checks.`,
    risk: 'Underlying-strategy risk the aggregator inherits from every pool it routes to, plus its own contract risk.',
  },
  'Onchain Capital Allocator': {
    core: (p, capital, chain) => `Deposit ${usd(capital)} into a ${p.name} vault on ${chain} and hold the vault shares in the farming wallet for the full qualifying window.`,
    second: (p, capital, chain) => `Add a second, smaller ${usd(Math.max(25, Math.round(capital / 2)))} deposit to another ${p.name} vault on ${chain} when one is open, spreading across curators rather than doubling one bet.`,
    cadence: (p) => `Review the vault's curator reports on ${p.name} weekly; allocators reward balances that stay while strategies rotate underneath them.`,
    risk: 'Curator strategy risk: the vault is only as good as the markets its curator picks, and withdrawals can queue when a market is illiquid.',
  },
  'Risk Curators': {
    core: (p, capital, chain) => `Deposit ${usd(capital)} into a lending vault curated by ${p.name} on ${chain} and hold the shares; curated vaults are where a curator's own token, if one comes, would look first.`,
    second: (p, capital, chain) => `Spread a further ${usd(Math.max(25, Math.round(capital / 2)))} across a second ${p.name}-curated vault on ${chain} with a different collateral mix.`,
    cadence: (p) => `Read ${p.name}'s curator updates weekly and be ready to exit a vault whose collateral list changes for the worse; staying is a decision, not a default.`,
    risk: 'Bad-debt risk inside curated markets and curator discretion: the curator can change the markets inside the vault, which is the point and the risk.',
  },
  'Basis Trading': {
    core: (p, capital, chain) => `Deposit ${usd(capital)} of USDC into ${p.name}'s basis vault on ${chain} and hold the position; basis vaults accrue from funding, and balances held are what a launch would reward.`,
    second: (p, capital) => `Keep a further ${usd(Math.max(25, Math.round(capital / 2)))} of USDC idle in the same wallet as a top-up reserve for ${p.name}, so a deposit window or a share-price dip can be met without bridging.`,
    cadence: (p) => `Check ${p.name}'s reported yield weekly; a basis strategy that stops earning is a reason to leave, not to add.`,
    risk: 'Funding-rate risk: the strategy earns while funding is positive and can bleed when it flips, and the vault share price carries that history.',
  },
  RWA: {
    core: (p, capital, chain) => `Mint or buy ${usd(capital)} of ${p.name}'s yield-bearing asset on ${chain} and hold it in the farming wallet; some RWA issuers ask for a light KYC check before the first mint.`,
    second: (p, capital, chain) => `If ${p.name} lists the asset in a lending market on ${chain}, supply a small part of it there as well, so the wallet both holds and uses the asset.`,
    cadence: (p) => `Confirm the asset's reported backing and redemption terms on ${p.name} monthly; RWA positions are slow, and the check is the cadence.`,
    risk: 'Redemption and issuer risk: the token is a claim on off-chain assets, so its terms, not its price chart, are what to read.',
  },
  'Prediction Market': {
    core: (p, capital, chain) => `Fund the account with ${usd(capital)} on ${chain} and place small positions across eight to ten of ${p.name}'s most liquid markets rather than one large bet.`,
    second: (p, capital) => `Provide liquidity on two or three markets on ${p.name} where the book is thin, quoting both sides in small size; market makers are the users prediction venues most want to keep.`,
    cadence: (p) => `Trade a little on ${p.name} every week and settle finished markets promptly; consistent two-sided activity is the pattern its rewards have historically counted.`,
    risk: 'Binary loss: every position can settle at zero, so size each one as money spent on activity, not invested.',
  },
  Insurance: {
    core: (p, capital, chain) => `Buy ${usd(capital)} of cover from ${p.name} on ${chain} against a position you actually hold, and keep the policy for its full term.`,
    second: (p, capital, chain) => `Stake a smaller ${usd(Math.max(25, Math.round(capital / 2)))} into ${p.name}'s underwriting pool on ${chain} if it is open; underwriters and cover buyers are the two sides a launch would count.`,
    cadence: (p) => `Renew or extend the cover on ${p.name} when it lapses, so the wallet shows a continuing policy rather than a single purchase.`,
    risk: 'Claim conditions: cover pays only on the events and evidence the policy names, and underwriting stakes can be drawn on by claims from other users.',
  },
  Launchpad: {
    core: (p, capital, chain) => `Register the wallet on ${p.name} (${chain}) and complete its participation steps, then stake or commit ${usd(capital)} toward the next sale it runs.`,
    second: (p, capital) => `Take part in one full sale cycle on ${p.name}, including holding the allocation through its vesting start; launchpads weight completed cycles over registrations.`,
    cadence: (p) => `Check ${p.name}'s sale calendar weekly and keep the stake in place between sales; unstaking usually resets allocation weight.`,
    risk: 'Lockup risk on stakes and allocation risk on the sales themselves: a launched token can open below its sale price.',
  },
  'Stablecoin Issuer': {
    core: (p, capital, chain) => `Mint ${usd(capital)} of ${p.name}'s stablecoin on ${chain} against its accepted collateral and hold the minted coins in the farming wallet.`,
    second: (p, capital, chain) => `Supply part of the minted stablecoin to its deepest lending or LP market on ${chain}, so the wallet both mints and puts the coin to work.`,
    cadence: (p) => `Hold the position on ${p.name} across the full window and check the peg weekly; mint-and-hold balances are the balance an issuer's launch counts.`,
    risk: 'Depeg risk on the stablecoin and collateral risk behind it; an algorithmic or thinly backed coin can lose its peg quickly.',
  },
  Privacy: {
    core: (p, capital, chain) => `Deposit ${usd(capital)} into ${p.name}'s shielded pool on ${chain} and make two or three private transfers between your own wallets over the following weeks.`,
    second: (p, capital) => `Keep part of the deposit shielded on ${p.name} for the full window; time inside the pool is the usage pattern privacy protocols can actually measure.`,
    cadence: (p) => `Make one private transfer on ${p.name} every week or two rather than all at once, and keep records of your own deposits for your own compliance.`,
    risk: 'Regulatory and relayer risk around privacy tooling, and contract risk on the pool; use only funds whose source you can document.',
  },
  Chain: {
    core: (p, capital, chain) => `Bridge ${usd(capital)} to ${p.name}'s chain and make it the wallet's home for the window: gas, swaps and deposits all happen there, in the chain's own explorer record.`,
    second: (p, capital) => `Use two or three of the chain's native applications with the bridged funds, so the wallet's activity on ${p.name} is a pattern of use and not one bridge transaction.`,
    cadence: (p) => `Transact on ${p.name} every week, even small amounts; chain-level programs count active weeks and distinct applications, not balances alone.`,
    risk: 'Bridge risk on the way in and ecosystem risk on a young chain: keep the bridged amount to what the position needs.',
  },
  Indexes: {
    core: (p, capital, chain) => `Mint ${usd(capital)} of ${p.name}'s index token on ${chain} and hold it; index holders are the users an index protocol's own launch would be built around.`,
    second: (p, capital, chain) => `Supply part of the index token to its lending or LP market on ${chain} when one exists, so the position earns while it waits.`,
    cadence: (p) => `Hold through ${p.name}'s rebalances and check the basket monthly; selling at every rebalance is the pattern to avoid.`,
    risk: 'Basket risk: the index is the sum of its parts, including its weakest constituent, plus the risk of the mint contract itself.',
  },
  Generic: {
    core: (p, capital, chain) => `Deposit ${usd(capital)} of USDC into ${p.name}'s core product on ${chain} and keep the position open; a real, held balance is the first thing any launch counts.`,
    second: (p, capital, chain) => `Use ${p.name}'s second main feature on ${chain} as well, a further ${usd(Math.max(25, Math.round(capital / 2)))} of activity, so the wallet shows breadth and not a single deposit.`,
    cadence: (p) => `Make one qualifying action on ${p.name} every week, a deposit, a trade or a vote, and keep the core position untouched between actions.`,
    risk: 'Smart-contract risk on a protocol with no token and no token-holder governance yet; size the position as exploration, not savings.',
  },
};

/** Categories whose rows are products of a wider platform: the risk note says so plainly. */
const PRODUCT_CATEGORIES = new Set(['Stablecoin Wrapper', 'Dual-Token Stablecoin']);

/** The standing risk note for one row: its playbook's risk, plus any caveat its record raises. */
export function riskNote(p: SnapshotProtocol, tier: Tier): string {
  const parts = [playbookFor(p).risk];
  if (tier === 'extended') {
    parts.push('Extended-tier row: it passes every screen the snapshot\'s fields allow, but the snapshot carries no parent-protocol record, so confirm it is not a product of a parent protocol before sizing up.');
  }
  if (PRODUCT_CATEGORIES.has(p.category ?? '')) {
    parts.push('This row is a product of a wider platform: if a token comes, it may be the parent platform\'s, with this product\'s users counted through it.');
  }
  if (p.change_7d !== null && p.change_7d <= -25) {
    parts.push(`TVL fell ${Math.abs(round1(p.change_7d))}% in the snapshot's seven days: momentum is against it, and the model's factor says so openly.`);
  }
  if (p.listed_at === null) {
    parts.push('The snapshot records no listing date, so the maturity factor uses the snapshot\'s median age rather than this protocol\'s own.');
  }
  return parts.join(' ');
}

const round1 = (n: number): number => Math.round(n * 10) / 10;

/** A step that reads the snapshot's own momentum figure and sets the position's posture by it. */
function momentumStep(p: SnapshotProtocol): FarmStep {
  const g = p.change_7d;
  if (g === null) {
    return {
      text: `The snapshot records no seven-day TVL change for ${p.name}, so there is no momentum signal to read: fund it at the standard size for its TVL tier and let the weekly cadence, not a trend, decide whether it ever earns a larger position.`,
      cost: 'the standard position only, nothing added on a guess',
      time: '5 minutes to note in the farm log',
    };
  }
  const mag = Math.abs(round1(g));
  if (g >= 25) {
    return {
      text: `${p.name}'s TVL grew ${mag}% in the snapshot's seven days, a strong run: open the position promptly rather than phasing it in over a month, because activity windows on fast-growing protocols are usually measured from the growth, and a late wallet joins a longer queue.`,
      cost: 'the standard position, opened this week rather than staged',
      time: 'inside the usual setup time',
    };
  }
  if (g >= 3) {
    return {
      text: `${p.name}'s TVL grew ${mag}% over the snapshot's seven days: the protocol is expanding, so keep the weekly cadence tight and bring the second action in on schedule; growth phases are when qualifying windows are usually counted.`,
      cost: 'nothing beyond the planned position',
      time: '5 minutes, once',
    };
  }
  if (g > -3) {
    return {
      text: `${p.name}'s TVL was nearly flat over the snapshot's seven days (${round1(g)}%): no momentum either way, so judge it on its product and its category, keep the standard size, and revisit the posture only if the trend breaks.`,
      cost: 'nothing beyond the planned position',
      time: '5 minutes, once',
    };
  }
  if (g > -25) {
    return {
      text: `${p.name}'s TVL slipped ${mag}% in the snapshot's seven days: keep the position at the standard size and do not average down; a shrinking protocol can still launch, but it has not earned a larger share of the farm budget.`,
      cost: 'the standard position only; no averaging down',
      time: '5 minutes, once',
    };
  }
  return {
    text: `${p.name}'s TVL fell ${mag}% in the snapshot's seven days, a steep slide: open at half the standard size and stage any increase over a month, so a protocol in retreat cannot take a full position down with it.`,
    cost: 'half the standard position to open',
    time: '10 minutes, once',
  };
}

/** A step that rotates the weekly action across three or more chains instead of repeating one. */
function rotationStep(p: SnapshotProtocol): FarmStep {
  const list = p.chains.join(', ');
  return {
    text: `Rotate the weekly action across ${p.name}'s chains — ${list} — one chain a week in turn, instead of repeating everything on ${p.chains[0]!}: multi-chain programs commonly count distinct chains per wallet, and the rotation costs little more than the single-chain version.`,
    cost: 'a small gas balance left on each chain in turn',
    time: '10 minutes a week',
  };
}

/** A step that times the farm by how long the protocol has already run with no token. */
function timingStep(p: SnapshotProtocol, age: number | null): FarmStep {
  if (age === null) {
    return {
      text: `${p.name} has no listing date in the snapshot, so its clock is unreadable: treat the farm as open-ended, spend at the slow cadence, and re-check the listing record monthly — a date appearing is itself a signal worth catching.`,
      cost: 'nothing beyond the slow cadence',
      time: '5 minutes a month',
    };
  }
  if (age < 180) {
    return {
      text: `Listed ${age} days ago, ${p.name} is young: a token, if one comes, is likely a long way off, so pace the spend — the cheap early cadence now, and the fuller position only if it is still growing in six months.`,
      cost: 'the early cadence only; the fuller position deferred',
      time: 'a calendar note six months out',
    };
  }
  if (age < 730) {
    return {
      text: `${p.name} has run ${age} days with no token, long enough to prove a product and short enough that a launch is still a live question: the holding window in this plan is sized to that middle age, neither a sprinter's nor a marathoner's.`,
      cost: 'the planned position, no more',
      time: '5 minutes, once',
    };
  }
  return {
    text: `After ${age} days with no token, ${p.name} is a long-distance case: launches this late tend to reward unbroken history over recent size, so protect the streak — never let a week pass with no qualifying action, even a small one.`,
    cost: 'one small action a week, protected',
    time: '10 minutes a week',
  };
}

/**
 * A protocol's farm plan: nine to eleven steps, each an action with a cost and a time, derived
 * from the protocol's own record (category playbook, chains, TVL, age, 7-day momentum) and
 * never from a hand-written list.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null): FarmStep[] {
  const chain = p.chains.length > 0 ? p.chains[0]! : 'its main chain';
  const secondChain = p.chains.length > 1 ? p.chains[1]! : null;
  const tier = gasTier(chain);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const book = playbookFor(p);
  const steps: FarmStep[] = [
    {
      text: `Set up a fresh wallet for ${p.name} alone, fund it on ${chain} with the position money plus gas, and keep its seed phrase offline; one wallet per protocol keeps every farm separable.`,
      cost: GAS_SETUP[tier],
      time: '10 minutes',
    },
    { text: book.core(p, capital, chain), cost: `${usd(capital)} of capital, held in the position`, time: '20 minutes to set up' },
    { text: book.second(p, capital, chain), cost: `${usd(Math.max(25, Math.round(capital / 2)))} more of capital, held alongside the first`, time: '15 minutes' },
    { text: book.cadence(p), cost: GAS_WEEK[tier], time: '10 minutes a week' },
    {
      text: `Hold the position for at least ${hold} days without withdrawing, so the activity stands in more than one weekly snapshot of ${p.name}'s TVL.`,
      cost: `the full ${usd(capital)} stays in the position for the window`,
      time: `${hold} days`,
    },
  ];
  steps.push(momentumStep(p));
  if (secondChain !== null) {
    steps.push({
      text: `Repeat the core action in small size on ${secondChain}, where ${p.name} also runs, so the wallet is active on two of its chains rather than one.`,
      cost: `about ${usd(Math.max(25, Math.round(capital / 4)))} of capital and ${GAS_WEEK[gasTier(secondChain)]} to start`,
      time: '15 minutes, once',
    });
  }
  if (p.chains.length >= 3) steps.push(rotationStep(p));
  steps.push(timingStep(p, age));
  steps.push(
    {
      text: `Watch ${p.name}'s own announcements and points page, and claim only through a link the protocol itself publishes; never pay a fee or sign a message to "unlock" a claim.`,
      cost: 'nothing to check, and never pay to claim',
      time: '5 minutes a week',
    },
    {
      text: `Keep a farm log of the ${p.name} wallet, its ${chain} transactions and their dates across the ${hold} days, and know the exit before you need it: how the position unwinds, and what it costs on a bad day.`,
      cost: 'nothing but the log',
      time: '10 minutes, once',
    },
  );
  return steps;
}

// ---------------------------------------------------------------- the board

/** The protocols the board ranks: the watchlist in full, plus every other protocol that passes the screen. */
export function boardProtocols(snapshot: Snapshot): { protocol: SnapshotProtocol; tier: Tier }[] {
  const watch = new Set(snapshot.watchlist);
  const out: { protocol: SnapshotProtocol; tier: Tier }[] = [];
  for (const p of snapshot.protocols) {
    if (watch.has(p.slug)) out.push({ protocol: p, tier: 'watchlist' });
    else if (passesScreen(p)) out.push({ protocol: p, tier: 'extended' });
  }
  return out;
}

/** The board, strongest implied value first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardRow[] {
  const table = multipleTable(snapshot, model);
  const ages = snapshot.protocols.map((p) => ageDays(snapshot.as_of, p.listed_at)).filter((a): a is number => a !== null);
  const medianAge = Math.round(median(ages));
  const scored = boardProtocols(snapshot).map(({ protocol: p, tier }) => ({ p, tier, s: score(p, snapshot.as_of, table, medianAge, model) }));
  scored.sort((a, b) => b.s.implied - a.s.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map(({ p, tier, s }, i) => ({
    rank: i + 1,
    slug: p.slug,
    name: p.name,
    category: p.category,
    chains: p.chains,
    tvl_usd: p.tvl_usd,
    change_7d: p.change_7d,
    mcap_usd: p.mcap_usd,
    listed_at: p.listed_at,
    gecko_id: p.gecko_id,
    symbol: p.symbol,
    token_status: 'pre-token',
    tier,
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      category_multiple: s.multiple,
      category_peers: s.peers,
      momentum_multiplier: round4(s.momentumMult),
      maturity_multiplier: round4(s.maturityMult),
      breadth_multiplier: round4(s.breadthMult),
      confidence: s.confidence,
      confidence_label: s.confidenceLabel,
    },
    farm_steps: farmSteps(p, s.age).map(stepText),
  }));
}

/** The live-token protocols, by market cap, with the multiple each one actually trades at. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p))
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1))
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
      multiple: p.mcap_usd !== null && p.tvl_usd > 0 ? round4(p.mcap_usd / p.tvl_usd) : null,
    }));
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData } {
  const board = buildBoard(snapshot, model);
  const table = multipleTable(snapshot, model);
  const ages = snapshot.protocols.map((p) => ageDays(snapshot.as_of, p.listed_at)).filter((a): a is number => a !== null);
  const live = liveRows(snapshot);
  const watch = new Set(snapshot.watchlist);
  const categories = [...table.byCategory.values()].sort((a, b) => b.peers - a.peers || (a.category < b.category ? -1 : 1));
  const medianAge = Math.round(median(ages));
  const scoredBySlug = new Map(boardProtocols(snapshot).map(({ protocol: p }) => [p.slug, score(p, snapshot.as_of, table, medianAge, model)]));
  const radar: RadarData = {
    as_of: snapshot.as_of,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    global_multiple: table.global,
    median_age_days: medianAge,
    universe_size: snapshot.protocols.length,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    extended_size: board.filter((r) => r.tier === 'extended').length,
    live_size: live.length,
    categories,
    rows: board.map((r) => {
      const p = snapshot.protocols.find((x) => x.slug === r.slug)!;
      const s = scoredBySlug.get(r.slug)!;
      return {
        rank: r.rank,
        slug: r.slug,
        name: r.name,
        category: r.category,
        chains: r.chains,
        tvl_usd: r.tvl_usd,
        change_7d: r.change_7d,
        listed_at: r.listed_at,
        tier: r.tier,
        age_days: r.age_days,
        implied_value_usd: r.implied_value_usd,
        implied_low_usd: s.impliedLow,
        implied_high_usd: s.impliedHigh,
        category_multiple: r.model.category_multiple,
        category_peers: r.model.category_peers,
        momentum_multiplier: r.model.momentum_multiplier,
        maturity_multiplier: r.model.maturity_multiplier,
        breadth_multiplier: r.model.breadth_multiplier,
        confidence: r.model.confidence,
        confidence_label: r.model.confidence_label,
        farm_steps: r.farm_steps,
        risk: riskNote(p, r.tier),
      };
    }),
    live,
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  if (board.length < 100 || board.length > 4000) return `the board has ${board.length} rows, outside 100..4000`;
  const slugs = new Set(board.map((r) => r.slug));
  const known = new Set(snapshot.protocols.map((p) => p.slug));
  for (const r of board) if (!known.has(r.slug)) return `${r.slug} is not a protocol in the snapshot`;
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.trim().length < 20 || s.trim().length > 600) return `${r.slug} has a farm step of ${s.trim().length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0 || r.implied_value_usd > 100_000_000_000_000) {
      return `${r.slug} has implied value ${r.implied_value_usd}`;
    }
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
