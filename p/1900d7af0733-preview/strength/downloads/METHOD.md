# Bear-market Token Strength Tracker: METHOD v1.0
Frozen 2026-12-05 ~08:30 UK, BEFORE any ranking was computed or looked at. Any later change bumps the version and is logged in CHANGELOG.md with the reason. Build task GB-282.
Status: research, not financial advice. Bottom-signal panel approved 08:16 UK 5 Dec 2026 (v1.0b).

## 0. Data (free only, v1)
- Prices/volumes: daily UTC candles. Venue priority per token: Binance spot USDT (api / data-api.binance.vision, same data as the bulk archive) > Bybit spot > OKX spot > Hyperliquid perp candleSnapshot (public info only) > CoinGecko free market_chart (365d max, so it cannot reach the anchor). The close used is the venue's 00:00 UTC daily close. No wicks/highs/lows used anywhere in scoring.
- 1000x contracts (1000PEPE, kPEPE etc.) are divided back to per-token price. Migrations are stitched at a fixed swap ratio: MKR->SKY (1:24000), FTM->S (1:1), MATIC->POL (1:1), plus any others listed in data/id_map.csv with the ratio used.
- Universe membership: CoinMarketCap historical snapshot page (weekly, Sunday) at or before the anchor = point-in-time (PIT) top 300; UNION CoinGecko /coins/markets current top 300; UNION Hyperliquid main-dex perps not flagged isDelisted.
- Fundamentals: DefiLlama free (fees/revenue overview, stablecoin supply). Circulating supply now: CoinGecko markets; at anchor: CMC snapshot. Sentiment: alternative.me F&G. ETF flows: Farside. Funding: Binance futures + HL fundingHistory. OI: whatever free history exists (gaps shown, not invented).
- Raw responses are stored unchanged under raw/<source>/. Derived panel: data/panel.parquet (token x day), queryable via DuckDB (data/strength.duckdb views).
- Things that cannot be backfilled for free (HL asset contexts, OI, funding snapshots, CoinGecko markets) are snapshotted daily from v1 start onward into snapshots/YYYY-MM-DD/.

## 1. Universe and boards
- Excluded from all boards: stablecoins, wrapped/bridged assets, liquid-staking/restaking tokens, LP/yield-bearing receipts, gold/commodity tokens, tokenised stocks/indices, CEX "earn" tokens. (Rule-based list in data/excluded.csv with reason.)
- Exchange-token cohort (own board, not ranked against main): BNB, OKB, LEO, BGB, CRO, GT, WBT, plus KCS, HT/HTX, MX, BTSE-style CEX tokens if present.
- Dead/delisted: kept at last tradable close; if the venue delisted and no other venue trades it, last close carried with a 'delisted' flag; tokens that went to zero/were exploited count as -100%. Never silently dropped.
- Canonical id = CoinGecko id. data/id_map.csv maps CG id <-> CMC slug/symbol <-> Binance/Bybit/OKX symbol <-> HL coin.
- Data-quality flag: any |single-day close move| > 80% is flagged for review (kept, not deleted).
- MAIN board: not excluded, not exchange token, >=180 days of daily closes as of score date, 30d median daily USD volume >= $3,000,000 (venue volume, or CoinGecko aggregated volume when available, the larger), and listed on/before anchor+7d.
- NEW-LISTINGS board: first close after anchor+7d; all returns measured from its own first close (listing date), vs BTC/alt index over the same window. Provisional until >=3 qualifying weeks.
- ILLIQUID board: everything else non-excluded (fails volume or history).
- Benchmarks are not ranked: BTC, ETH, alt index.

## 2. Anchor and legs
- Primary anchor A0 = date of BTC's highest daily close (Binance BTCUSDT) in the current cycle (searched over 2024-01-01..today). Must be verified from data; expected ~6 Oct 2025.
- Robustness anchors: A1 = ETH's highest daily close date in the same search window; A2 = A0 + 14 days (removes the immediate post-top crash window).
- Legs: zigzag on BTC daily close starting at A0, reversal threshold 8% (primary) and 12% (robustness), 15% reported for reference. Each leg records: start pivot date, end pivot date, date knowable (first close that confirms the reversal by >= threshold), BTC % move. The final leg is 'open/provisional' and is excluded from leg-based components.
- Weeks: ISO weeks Mon 00:00 to Sun close UTC; only completed weeks are scored. A 'BTC down week' = BTC weekly close-to-close return < 0.

## 3. Benchmarks
- BTC: Binance BTCUSDT close.
- Alt index (primary): equal-weight of daily simple returns of all MAIN-eligible-by-liquidity members that day, excluding BTC, ETH, excluded types and exchange tokens; each token is compared to a leave-one-out version (itself removed). Daily returns clipped at +/-80% for the index only.
- Sensitivity: cap-weighted alt index with each weight capped at 10% (weights from anchor-snapshot market cap).

## 4. Defensive Strength score (0-100)
All components computed from the token's start date (anchor A, or listing date for new listings) to the last completed daily close. Each component is converted to a cross-sectional percentile rank (0-100) within its board, then weighted:
- 0.20 Excess vs BTC: ln(P_t/P_A) - ln(BTC_t/BTC_A).
- 0.20 Capture asymmetry: upside capture - downside capture, where downside capture = mean(token return over completed BTC down-legs)/mean(BTC return over those legs), upside capture likewise over completed up-legs. Shrunk toward the board median by n/(n+3) where n = number of completed legs the token has data for.
- 0.15 Consistency: share of completed BTC down-weeks in which the token beat the leave-one-out alt index; shrunk toward 0.5 by n/(n+3), n = qualifying down-weeks.
- 0.15 RS trend: OLS slope of ln(token/BTC) on day number over the last 84 daily closes (12 weeks).
- 0.10 -Drawdown: max drawdown of the token's daily close since A (shallower = better).
- 0.10 Information ratio: mean(daily return - leave-one-out alt index return)/std * sqrt(365), since A.
- 0.10 -Recovery days: for each completed BTC down-leg, days from the leg's end pivot until the token closes at/above its own close on the leg's start pivot; unrecovered legs count days to today (censored). Mean across legs. Fewer = better. Shrunk like capture.
- Provisional flag: < 3 qualifying BTC down-weeks of data.

## 5. Bull Readiness score (0-100)
- 0.35 Capture asymmetry percentile (same as above).
- 0.25 8-week rank momentum: percentile of ln(token/BTC) change over the last 56 daily closes.
- 0.15 Fees/revenue growth: DefiLlama fees of the mapped protocol(s), last 30d vs the 30d ending ~90 days earlier (or change_30dover30d if only that is available). No fee data = neutral 50 and flagged 'no fee data'.
- 0.15 Supply cleanliness: mean of percentile(-circulating supply growth since anchor, CMC snapshot vs now) and percentile(float = circulating/max, or /total if no max). Missing = neutral 50, flagged.
- 0.10 Positioning: percentile of -(7d mean HL funding) (more negative funding = more crowded short = better). Non-HL tokens neutral 50, flagged.

## 6. Flags
- event-driven: Defensive rank drops by >30 places when the token's single best week is removed from its series (week return replaced by the alt index's week return).
- supply-inflation: circulating supply up > 15% since anchor. unlock: CoinGecko/other free unlock data not reliably available in v1 -> 'unlock data unavailable' unless found.
- low-float: circulating/max (or /total) < 35%.
- exchange-token (cohort), HL-tradeable (listed on HL main dex, not delisted), data-gap (> 5% missing days), move>80% (data-quality), delisted.

## 7. Robustness
Recompute Defensive ranks on the 3 anchors x 2 zigzag thresholds (8%, 12%) = 6 variants. Publish median rank and min-max range. Tokens whose range > 100 places are marked 'unstable'.

## 8. Validation (follows the desk's backtest rules: big samples, OOS, costs, sample size and confidence stated before any verdict)
- Point-in-time weekly replay, current cycle: at every completed week-end t from A0+8 weeks onward, recompute the Defensive score using only data <= t over the PIT anchor-snapshot universe (no survivorship: dead tokens stay). Freeze top-decile and top-10 baskets (equal weight). Forward 30d and 90d return vs the leave-basket-out equal-weight alt index, net of 0.30% per side (fees 0.10% + slippage 0.20%) on entry and exit.
- IC: Spearman rank correlation of score at t vs next-4-week excess return vs alt index, per week; report mean IC, t-stat (Newey-West-free: simple t on weekly ICs, with overlap noted), hit rate.
- Controls: same tests for (a) 12-week BTC-relative momentum alone, (b) low beta (lowest 90d beta to BTC). Also rerun with ZEC and HYPE removed.
- 2022 replay (out of sample, different cycle): anchor = BTC highest daily close in 2021 (expected 8 Nov 2021), universe = CMC snapshot at or before it (top 300). Scores computed monthly through the bear (to BTC's lowest daily close in 2022); forward 12-month excess return of top decile and top quintile vs bottom quintile and vs alt index, plus IC (score vs forward 90d and 12m excess). Bottom-period scores (scores as of the last months before the 2022 BTC closing low) are the headline test. If free data cannot cover enough 2022 tokens (<100 scored), the replay is published as PENDING with the coverage shown.
- Every result states N (weeks, baskets, token-observations), and a confidence label: LOW (<30 independent obs or |t|<2), MEDIUM, HIGH. Overlapping forward windows are flagged as not independent.

## 9. Narratives
- Primary tag + secondary tags per token from CoinGecko category membership, mapped to the tracker's own categories (data/categories.csv, ~35: L1, L2/rollups, privacy, AI agents, AI infra/compute, DePIN, data/oracles, quantum-resistant, RWA, tokenised-treasury infra, perps/derivatives DEX, spot DEX, lending, liquid staking infra, restaking, stablecoin infra/yield, payments, BTCfi, Bitcoin L2, Solana ecosystem, Ethereum ecosystem, Base, Hyperliquid ecosystem, memes, politifi, gaming/GameFi, metaverse, NFT, SocialFi, prediction markets, launchpads, infra/middleware, interoperability/bridges, storage, identity, ZK, modular/DA, exchange tokens (cohort), wallets, insurance, DeSci, music/media). Primary tag = first matching category in that priority list.
- Category index only when >=5 MAIN-board members; equal-weight; reported per leg vs BTC and with breadth (% of members beating BTC).

## 10. Bottom-signal panel (approved 08:16 UK 5 Dec 2026; shown, not used for scores)
- Stage 1 Capitulation: >= 6 of 9 lit within the same rolling 4-week window: MVRV<1 or STH-MVRV<0.8; BTC weekly close < 200-week MA; Mayer multiple < 0.8; Puell < 0.5 or hash-ribbon capitulation (30d MA hash < 60d MA); F&G <= 15 on >= 10 of last 20 days; 7d mean BTC funding < 0; aggregate OI >= 40% below peak; record spot-ETF weekly outflow; < 10% of top-100 above their 50d MA.
- Stage 2 Base: 8 weeks with no new BTC closing low AND >= 3 of 4 improving (funding, ETF flows, stablecoin supply, Coinbase premium).
- Stage 3 Confirmed: 200w MA reclaimed on weekly close; breadth thrust > 60% of top-100 above 50d MA within 20 days; 4-week ETF flows positive; higher low then weekly close above 21-week EMA; held 4 weekly closes. Reset to stage 1/none on a weekly close below the cycle low.
- Any input without a free source is shown 'unavailable' (never estimated).

## 11. Reports
- Daily snapshot (scripts/daily_snapshot.py): raw snapshots + incremental price update + scores + page data.
- Weekly (scripts/weekly_rescore.py, Mondays after the Sunday close): full rebuild, robustness grid, frozen baskets, validation update, markdown report in reports/.

## 12. Macro & liquidity context panel (context only; NOT counted in bottom stages until calibrated on 2018/2022)
Each item shows current reading, date, and trend (4w and 13w change), source, or 'pending' if no free source works:
- Net liquidity = Fed balance sheet (FRED WALCL) - TGA (WTREGEN) - reverse repo (RRPONTSYD), $bn, weekly.
- Global M2 proxy: US M2 (M2SL) plus whatever free non-US M2 series FRED carries (listed explicitly), USD terms; if only US available it is labelled 'US M2 only'.
- Rates/QT status note (from FRED fed funds DFF trend and WALCL trend; text note).
- DXY (stooq/Yahoo; FRED DTWEXBGS broad dollar as fallback), US10Y (DGS10), 10y real yield (DFII10), USDJPY (yen carry), Nasdaq-100 trend (vs 50d/200d MA), HY OAS (BAMLH0A0HYM2).
- BTC dominance (CoinGecko global, current; history from daily snapshots onward / CMC historical snapshots), ETH/BTC (daily closes).
- Cycle timing: days since BTC closing top vs 2017-18 and 2021-22 top-to-bottom (computed from Binance/CMC closes, not assumed).
- Slots (manual/pending unless a free source is found): SBR/regulatory notes, MSTR mNAV, miner stress (hash ribbons/Puell from blockchain.info if available), alt unlocks.

## 13. Cash-flow quality (side data only; v1 score weights unchanged)
Added 08:17 UK 5 Dec 2026 (inspired by a public HYPE scorecard; figures are recomputed independently from DefiLlama, never copied).
- Per token (mapped DefiLlama protocol(s) via gecko_id): fees 30d/365d, revenue 30d/365d, holders revenue 30d/365d (DefiLlama "dailyHoldersRevenue" = buybacks/burns/distributions to holders).
- Holder share = holders revenue / revenue (365d, fallback 30d annualised). Revenue YoY = last 365d vs prior 365d where history allows, else last 90d vs same 90d a year earlier; otherwise 'n/a'.
- Revenue ex-reserve/treasury yield: only where DefiLlama splits it out (e.g. stablecoin issuers' T-bill yield); otherwise 'not knowable (free data)'.
- Next-12m unlocks vs annualised buyback capacity: unlock $ from DefiLlama emissions (free endpoint if reachable) or 'unavailable'; buyback capacity = holders revenue last 90d x (365/90).
- Costs reported y/n: whether the project publishes operating costs/expenses (DefiLlama 'earnings' / incentives data present = y; else n/unknown).
- Tag for each top-ranked token: 'cash-flow strength' if holders revenue (annualised) >= 2% of market cap AND revenue YoY > 0 (or holder share >= 50% with revenue >= $10M/yr); otherwise 'narrative strength'. 'n/a' if no DefiLlama mapping.
- A proposed (NOT applied) v1.1 weight change is written in reports/proposed_v1_1.md.
