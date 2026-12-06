# Strength tracker v1.2 (PREVIEW) — frozen method

Status: PREVIEW ONLY. The live page and the daily/weekly routines are unchanged and still run METHOD.md v1.0.
Frozen: 2026-12-05, before any v1.2 backtest was run. The SHA-256 of this file is in METHOD_v1_2.sha256. Any rule change after this point gets a new version (v1.2.1+) and a fresh out-of-sample note.

## 0. Principles
- Every input is a free, public, keyless source. Anything that needs a paid plan or a new account is listed in §7 and not used.
- Point-in-time: a status on day t uses only data dated ≤ t. Percentiles are *expanding* (all history up to t) or *trailing* windows, never full-sample.
- Sample-size honesty: there are only 3 bear-market lows with full on-chain history (2015, 2018, 2022), plus the 2020 crash as a stress case. Every verdict is LOW confidence by construction. n = 3–4 cannot validate a rule. It can only reject a rule that misses badly or fires all the time.
- No wallet strings anywhere in the page or data. The publish guards from v1.0 stay as they are.

## 1. Data (v1.2 adds)
| Series | Source | History |
|---|---|---|
| BTC price, MVRV, market cap, supply | Coin Metrics community API (PriceUSD, CapMrktCurUSD, CapMVRVCur, SplyCur) | 2010+ |
| SOPR (all outputs, plus its 7D EMA) | checkonchain public chart `realised/sopr` | 2011+ |
| Realised loss / profit, USD per day | checkonchain `realised/realisedpnl_0` | 2009+ |
| % supply in profit (supply in loss = 1 − it) | checkonchain `unrealised/pctsupplyinprofit_all` | 2013+ |
| STH realised price (STH cost basis), STH-MVRV | checkonchain `unrealised/mvrv_sth` | 2013+ |
| Realised price, True Market Mean, cointime price | checkonchain `cointime/cointime_pricing_all_1` | 2009+ |
| Miner revenue vs estimated production cost | checkonchain `mining/revenuevscost` | 2009+ |
| Alt universes, point-in-time | CMC historical listings on 2014-07-13, 2018-06-15, 2019-09-12 and 2022-05-09, plus the live panel for now | per cycle |
| Macro | FRED: WRESBAL, SOFR, IORB/IOER, RPONTSYD, DGS2, NFCI, T5YIE, DTWEXBGS, WALCL, WTREGEN, RRPONTSYD, M2SL, VIXCLS, BAMLH0A0HYM2, DFEDTARU/L; Treasury fiscaldata daily TGA | varies |
| Vol | Deribit DVOL (2021+); 25d skew snapshot from the Deribit option book | 2021+ / now |
| Positioning | CFTC TFF CME Bitcoin (133741) leveraged funds; CME front-month vs spot basis (Yahoo BTC=F vs BTC-USD) | 2018+ |
| Perps | Funding and OI from Binance, Bybit, OKX and Hyperliquid (public info only) | now + short history |
| Stablecoins | DefiLlama total stablecoin supply (net issuance over 30d/90d) | 2017+ |
| Unlocks | DefiLlama emissions files already in raw/ | forward 30d |
| MSTR | Yahoo MSTR close; holdings and mNAV are quoted from cited third-party sources only | — |

## 2. The four statuses (they replace the single "N of 9 lit" count)
Each one is ON or OFF, with the date it last changed.

### (a) Capitulation seen
Component tests on day t:
- **C1 Realised-loss intensity:** RLI = 7-day mean realised loss (USD) ÷ realised cap (realised cap = Coin Metrics market cap ÷ MVRV). C1 = RLI > its 90th percentile over the trailing 1,095 days (needs at least 730 days of history).
- **C2 Valuation:** MVRV ≤ the 10th percentile of its expanding history (at least 4 years), OR STH-MVRV ≤ the 10th percentile of its expanding history (at least 3 years).
- **C3 Supply in loss:** % supply in profit ≤ the 10th percentile of its expanding history (at least 3 years).

A **capitulation day** = at least 2 of C1–C3 true. The status is ON from the first capitulation day and is latched for 180 days after the most recent capitulation day.
The **loss spike date** = the day of maximum RLI within the current latched episode.

### (b) Absorption seen
ON when all of these hold:
1. Capitulation is latched ON.
2. SOPR 7-day mean ≥ 1.0 on 7 consecutive daily closes.
3. No BTC daily close below the close on the loss spike date since that date.

A new lower close (below the loss-spike-date close) invalidates absorption immediately. It can re-arm on a later capitulation day.
Note: checkonchain's free series is SOPR (all outputs). aSOPR is not free with full history, so SOPR is used and labelled as such.

### (c) Trend repair
ON when all three hold:
- Daily close > STH realised price.
- Last weekly close (Sun UTC) > the upper edge of the bull market support band, i.e. max(20W SMA, 21W EMA).
- Daily close > 365-day SMA.

### (d) Alt rotation: broad vs narrow
The universe is fixed point-in-time: the top 40 by market cap on the PIT date, excluding BTC, ETH, stablecoins, wrapped/staked tokens and exchange tokens. For now it is the existing panel universe (v1.0 cohorts, ex BTC/ETH/stables).
Measures:
- **R1** % of the universe beating BTC over 30d, and over 90d.
- **R2** Equal-weight ALT/BTC index (daily rebalanced log-mean of coin/BTC) vs its 50D SMA.
- **R3** R1-30d recomputed excluding the 3 best performers (the ex-top-3 check).
- Context only, not voting: BTC dominance ex-stablecoins, and ETH/BTC vs its 50D SMA.

Status:
- **BROAD** = R1-90d ≥ 50% AND R2 above its 50D SMA AND R3 ≥ 40%.
- **NARROW** = R2 above its 50D SMA but R3 < 40% (a few names are carrying it).
- **NONE** otherwise.

## 3. De-duplicated price family (one vote)
200W MA, the Mayer multiple and the v1.0 breadth count are all functions of price, so they collapse into a single "price-family" vote. The vote is ON when at least 2 of 3 are lit (close < 200W MA; Mayer < 0.8; breadth ≤ the 10th percentile of the trailing 3 years). It is shown under its own label and does not count separately.

## 4. Context panel (no votes; shown with source and as-of)
- **Cost-basis lines:** realised price, True Market Mean, STH cost basis, cointime price.
- **Derivatives:**
  - OI in BTC terms, plus OI ÷ market cap, from Binance, Bybit, OKX and HL.
  - OI-weighted funding across those 4 venues, normalised to 8h.
  - CME front basis, annualised. This is approximate (front-month expiry assumed to be the last Friday of the month).
  - CFTC leveraged-funds net.
  - DVOL and 25d skew.
- **Flows:** ETF flows (v1.0 Farside source), shown next to CME basis and CFTC so basis-trade unwinds are visible.
- **Liquidity and rates:**
  - Fed net liquidity (WALCL − TGA − RRP), shown as the 4w and 13w change.
  - WRESBAL, SOFR − IORB (bp), SRF usage (RPONTSYD) and daily TGA.
  - 2y yield, NFCI, 5y breakeven.
  - Broad trade-weighted dollar DTWEXBGS, shown as the 13w % change. This replaces DXY.
  - Global M2 is demoted to slow context: only US M2 is free and current on FRED, shown as the 26w rate of change. It is labelled partial.
- **Stablecoins:** net issuance over 30d and 90d.
- **Miners:** revenue ÷ estimated production cost.
- **MSTR mNAV:** quoted, with method and source, because several definitions exist.
- **Unlocks:** the next 30 days for the tracked coins, from DefiLlama emissions.

## 5. Backtest protocol (fixed before running)
- Cycle lows (daily close, Coin Metrics PriceUSD):
  - 2015: the minimum close between 2014-06-01 and 2015-12-31.
  - 2018: the minimum between 2018-06-01 and 2019-06-30.
  - 2022: the minimum between 2022-06-01 and 2023-03-31.
  - The 2020 stress case is the minimum between 2020-02-01 and 2020-06-30.
- Scored per status and per new indicator:
  - **Fired:** whether it fired in the window [low − 365d, low + 365d].
  - **Lead/lag:** first fire date − low date, in days. Negative means early.
  - **Further drawdown:** from the first fire to the low.
  - **Forward return:** the 365-day BTC return from the first fire.
  - **False alarms:** fire episodes (new ON after at least 30 days OFF) that begin more than 365 days from any of the 4 lows, counted over the full history (2013-01 to 2026-11), plus in-window episodes that were followed by a close more than 20% below the fire close (labelled "early-fire drawdown").
- **Baseline (price only):** the first weekly close back above the 20W SMA after a drawdown of at least 50% from the prior ATH. Incremental value = the status's entry price vs the baseline's entry price, and lead/lag vs the baseline.
- **Disposition:**
  - An indicator that does not fire at 2 or more of the 3 bear lows, OR has more false-alarm episodes than hits, goes to "Details" (context only).
  - An indicator that adds nothing over the baseline (later and at a worse price in a majority of cycles) is cut from the status logic.
  - Nothing is tuned after the results are seen.
- Every result table states n and "LOW confidence (n ≤ 4)".

## 6. Today
The preview page shows the four statuses, the price-family vote and the context panel. The v1.0 "N of 9" count is kept in Details for comparison during the preview period.

## 7. Not used: needs a paid plan or a new account
- Coinalyze (aggregated OI and funding): needs an API key, i.e. a sign-up.
- Glassnode aSOPR / entity-adjusted metrics: paid.
- CryptoQuant: paid / account.
- ISM manufacturing new orders: the series is licensed and not on FRED. Free proxies are not used.
- Token Unlocks / Tokenomist API: paid. DefiLlama emissions are used instead.
- bitcoin-data.com full history: the free tier is limited to 4 years and 15 requests a day. Coin Metrics and checkonchain are used instead.

## Appendix A — single-indicator test definitions (added 2026-12-05 ~10:40 UK, before any test was run; METHOD_v1_2.sha256 holds both hashes)
Each indicator is tested as a daily boolean "lit" state, using the §5 scoring.
- **I1 RLI spike:** C1.
- **I2 MVRV ≤ 10th percentile (expanding).**
- **I3 STH-MVRV ≤ 10th percentile (expanding).**
- **I4 Supply in profit ≤ 10th percentile (expanding).**
- **I5 SOPR 7d mean ≥ 1 on 7 straight days,** after any day with SOPR 7d mean < 0.97 within the prior 90 days.
- **I6 Close > STH cost basis,** after 30 or more straight days below it.
- **I7 Close > True Market Mean,** after 30 or more straight days below it.
- **I8 Miner revenue < estimated production cost** (ratio < 1).
- **I9 Price family** (200W and Mayer both lit).
- **I10 NFCI 13w change < 0** (conditions easing). FRED, weekly, forward-filled.
- **I11 Fed net liquidity 13w change > 0.**
- **I12 Broad dollar DTWEXBGS 13w % change < −2%.**
- **I13 SOFR − IORB (IOER before 29 Jul 2021) ≥ +5bp:** funding stress (2018+).
- **I14 Stablecoin 90d net issuance > 0,** after 30 or more days ≤ 0 (DefiLlama, 2018+).
- **I15 DVOL ≥ the 90th percentile of its trailing 365d** (2021+; only the 2022 low is testable).
- **I16 CFTC leveraged-funds net position ≤ the 10th percentile of its trailing 156 weeks** (2018+).
- **I17 Binance funding 7d mean < 0** (2019-09+).
- **I18 US M2 26w rate of change > 0, turning up** (26w RoC rising over 4w).

"Fires at a low" = lit at least once in [low − 365d, low + 365d]. Episodes need 30 or more OFF days to count as a new episode. Indicators whose history doesn't cover a low are scored n/a for that low; they are not treated as misses.

## Amendment A1: go-live swap (5 Dec 2026, approved 10:53 UK; applied 11:00 UK, AFTER the backtest in reports/v1_2_backtest_20261205.md)
The frozen §1–§5 and Appendix A text above is unchanged. The backtest was run on those rules. A1 records what the live page does differently:
1. **Statuses shown:** (a) Capitulation seen, (b) 20W reclaim after the low, (c) Alt rotation (a description, not a signal), (d) Price family (one vote).
2. **Trend repair (STH cost basis + support band + 365D) is replaced in the status slot by the 20W reclaim check.** It is kept in Details as context, tagged "failed test" (7 false alarms vs 3 hits under the frozen rule).
3. **Absorption seen moves to Details**, tagged "failed test" (3 false alarms vs 2 hits).
4. **20W reclaim, live definition:** weekly close above the 20-week SMA after a drawdown low. The drawdown must be at least 50% from the cycle ATH, and the low is the lowest daily close since that ATH, so a new low resets it. It is ON when a completed weekly close since the low has been above the 20W SMA and the latest completed weekly close is still above it. The page shows the distance of the last weekly close and of the current price from the SMA.
   **Hindsight warning:** the backtest numbers for this check (first weekly close above the 20W SMA after the low: +159d, +100d, +68d, +53d for 2015, 2018, 2022 and the 2020 stress case) knew where the true low was. Live, the check only knows the lowest close so far, so it can fire on a relief rally before the real low (the frozen "BASELINE" row fired −226d and −299d before the 2015 and 2018 lows for that reason). Treat the backtest as a best case.
5. **Alt rotation** stays a description. The backtest showed BROAD did not predict alt outperformance (median 90d ALT/BTC about −14% after BROAD starts, n = 8).
6. **MVRV ≤ 10th percentile** is kept as the best single input (3/3 bear lows, 0 false alarms) and shown inside (a).
7. **v1.2.1 PAPER rule (not a public status):** Capitulation seen where the valuation leg is MVRV ≤ p10 only (STH-MVRV dropped). Logged daily to data_v1_2/paper_v1_2_1_log.csv from 2026-12-05 and judged only on data from that date. It was chosen after seeing the backtest, so in-sample history is not evidence. It shows on the page only as a "paper test" line in Details.
8. **Wiring:** scripts/daily_snapshot.sh calls scripts/v1_2/daily_v1_2.sh (after regime.py); scripts/weekly_rescore.sh calls scripts/v1_2/weekly_v1_2.sh (frozen-rule backtest refresh). publish_site.py also ships METHOD_v1_2.md. All v1.2 steps are non-fatal. The live page keeps the last good v1.2 data on failure.

## Amendment A2: 20W reclaim confirmation rule (5 Dec 2026, 10:54 UK; applied 11:01 UK, after the backtest)
- The 20W reclaim tile is published as **distance to reclaim** with a **NOT CONFIRMED** tag.
- It turns **CONFIRMED** only when both hold: (1) the last 2 consecutive completed weekly closes are above the 20W SMA (both after the drawdown low), and (2) the 20W SMA itself is higher than the week before (sloping up week over week).
- **This confirmation rule was added AFTER the backtest.** The backtest scored only "first weekly close above the 20W SMA after the low" (with hindsight on the low). The confirmation rule has no backtest and is judged on new data only, from 5 Dec 2026. The paper log records the daily confirmed flag (column reclaim20w_confirmed).
