# 3. Dashboard (`/dashboard`)

The dashboard shows your wealth at market value, in your analysis currency.

## Without transactions

As long as no transaction exists, a "No transactions yet" screen offers shortcuts: add a transaction, see transactions, manage brokers, manage accounts.

## Computation status

The daily portfolio history is computed on the server. An indicator shows **Computing…**, **Up to date as of …** or **Not computed yet**. The **Recompute** button restarts the computation (useful after a large import).

## Sections

- **Key indicators**: market value (including cash), unrealized gain (and cost basis), income and fees, performance (TWR).
- **Value over time**: value chart, with **Group by** (asset class, account, broker, country, currency, asset).
- **Performance**: TWR, annualized return (XIRR), gain, net contributions. The **Compare with…** field adds a benchmark index or asset (e.g. CW8, BTC).
- **Allocation**: donut at market value, groupable by asset class, account, broker, country, currency or asset.
- **Top & flop of the period**.
- **Dividends & interest (12 months)**: dividends, interest, staking.
- **Open positions**: quantity, average cost, price, value, unrealized gain, weight, fees. A note flags assets without a market price (the last transaction price is used instead).
- **Recent transactions** with a **View all** link.
- **Bank flows**: section marked "Coming soon".

## Understanding TWR and XIRR

- **TWR** (time-weighted return): the performance of your investments alone, without the effect of your deposits and withdrawals. Ideal for comparing with an index.
- **XIRR** (annualized return): your personal return per year, which takes into account the timing and amount of each contribution.
