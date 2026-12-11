# 5. Transactions (`/dashboard/transactions`)

## Transaction types

Buy, Sell, Deposit, Withdrawal, Dividend, Interest, Fee, Transfer in, Transfer out, Staking reward, Split, Saveback, Round-up, Savings plan.

Source of a transaction: **Manual**, **CSV import** or **Synchronization**.

## The list

- Summary cards: number of transactions, invested (buys), sale proceeds (sells), income (dividends, interest, rewards), fees, computed according to the filters.
- Columns: date, account/broker, type, asset, quantity, unit price, total, fees.
- Row menu: open, edit, delete, **Only this asset** (quick filter).

### Filters

Open the **Filters** panel:
- search (asset, notes);
- period: from / to, or shortcuts (7 days, 30 days, this month, last month, year to date, last year, 12 months);
- accounts, brokers, assets, types, sources, currencies;
- min/max amount and min/max quantity.

Click **Show results**. Active filters appear as chips that you can **Remove** one by one or **Clear all**. The "Synchronization" and "File import" filters apply when you arrive from a synchronization or an import.

### Export

**Export** button:
1. **Format**.
2. **Columns**: **Full**, **Compact** or **Tax** preset (for your tax return), or **Pick the columns** (including technical columns: identifiers, import file, sync ID).
3. **Scope**: apply the list's active filters, or export everything.
4. **CSV options**: separator (`,` `;` Tab `|`), decimal separator (1.5 / 1,5), header row. The **Excel FR** preset sets everything up for French-language Excel.
5. **Download**. The export is limited to the first 50,000 transactions.

## Add a transaction (`/dashboard/transactions/add`)

1. **Account** (required; if you don't have one, create it in Accounts).
2. **Transaction type**.
3. **Date** and **Time (optional)**: stored as entered, whatever your time zone.
4. **Asset**: search by symbol, name or ISIN. Results are grouped into **My assets** and **Market data**. If the asset can't be found, **Create an asset** (symbol, name, type, optional 12-character ISIN).
5. **Quantity**, **Total amount**, **Currency**.
6. **Unit price**: optional, computed from the total and the quantity if left empty.
7. **Fees**, **Fee currency** (same as the default currency), **Notes**.

Confirm with **Add transaction**, or **Add and continue** to enter several in a row.

Numbers accept "." or "," as the decimal separator (up to 18 decimals).

## Transaction detail (`/dashboard/transactions/:id`)

- Overview (date, account, type, asset, quantity, amounts, fees, currency, source, notes, external ID).
- **Effect on the position**: quantity, average cost, cost basis and realized gain/loss after the operation.
- **Origin**: manual entry, imported file (with a link to the transactions from the same import) or synchronization.
- **Transactions on this asset** and metadata (created on / updated on).

**Edit** opens the same form as adding; **Delete** is irreversible.
