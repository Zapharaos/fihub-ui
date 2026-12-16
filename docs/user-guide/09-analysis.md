# 9. Portfolio analysis (`/dashboard/analysis`)

Performance, risk and allocation indicators, with the figures that explain them. At the top: **Analysed accounts** (all or a selection) and the period (1M, 3M, 6M, YTD, 1Y, All).

> These are indicators computed from your data, not investment advice.

## Overview
- KPIs: market value, TWR, XIRR, volatility, max drawdown, Sharpe ratio, cash, idle cash.
- **Concentration**: weight of the largest position, of the top 5, HHI index, effective number of positions.
- **Actual vs target allocation** (bar = actual weight, line = target), with **Edit targets**.
- **Potential duplicates**: pairs of highly correlated positions that add little diversification.

## Positions
Table per asset: **Score** (0 to 100), indicator (**Reinforce?**, **Hold**, **Watch**, **Review**), weight, value, TWR, gap vs benchmark, volatility, max drawdown, Sharpe, beta, trend. Click a score to see its detail.

The score adds up 5 criteria: performance vs benchmark (35 pts), risk-adjusted return (20), concentration (15), trend (15), drop from the high (15). A criterion that can't be computed gets neutral points.

## Risk / return
Bubble chart: volatility on the x-axis, performance (TWR) on the y-axis, size = weight in the portfolio.

## Signals
Alerts ranked by severity (Critical, Warning, Positive, Info): under/outperformance vs benchmark, overweight position, sharp drop, duplicate, possible profit-taking, idle cash, gap from the target allocation, stale price. The **Simulate the sale** button opens the simulator.

**Sale simulator**: choose the account and the quantity (or the whole position), then **Simulate**. Result: sale proceeds, estimated fees, cost basis, gain/loss, estimated tax according to the wrapper (flat tax, PEA under/over 5 years, life insurance under/over 8 years, PER…), net after tax and new weight. An indicative estimate that ignores your personal tax situation.

## Rebalancing
Enter an optional **Extra contribution**, tick or untick **Allow sales**, then **Compute**. Fihub suggests moves (buy/sell, quantity, amount, estimated tax, reason) and shows the gap from the target before/after. Cash and the contribution are used first; sales favour the least-taxed wrapper. Targets must be defined (Settings tab).

## Settings
- **Signal thresholds**: underperformance, maximum weight of a position, drop from the high, outperformance, idle cash, duplicate correlation; **Notify me of critical signals** option.
- **Target allocation**: add targets per dimension (asset class, country, currency, asset). The sum per dimension cannot exceed 100%.
- **Benchmark per asset**: replace an asset's default benchmark.
