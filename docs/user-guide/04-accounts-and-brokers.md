# 4. Accounts and brokers

## Concepts

- A **broker** (or provider) is the institution: bank, broker, crypto exchange…
- An **account** is a specific wrapper at that provider (PEA, CTO, savings account, wallet…). **Every transaction belongs to an account.**

## Accounts page (`/dashboard/accounts`)

Header: total value, number of accounts shown, synchronized accounts (and those in error), link to the sync history. Charts show the breakdown **By account** and **by account type**. Accounts are grouped (Investment wrappers, Savings, Crypto, Bank, Other) and can be filtered with "Search an account or a broker".

Columns: name, type, currency, number of transactions, sync status, value, unrealized gain/loss.

### Create an account

Click **Add an account**, then fill in:

| Field | Tip |
|---|---|
| Provider | Required. |
| Account name | 1 to 100 characters, unique among your accounts. |
| Account type | Bank account, Broker, Crypto exchange, Crypto wallet, PEA, PEA-PME, Securities account (CTO), Life insurance, PER, Savings account, Other. **The type determines the tax treatment.** |
| Reference currency | e.g. EUR. |
| Reference (optional) | Masked IBAN, account number, public address… (200 characters max). |
| Opening date (optional) | Used for tax milestones (5 years for a PEA, 8 years for life insurance). **Fill it in.** |
| Track cash | On: deposits and withdrawals are the money flows and the cash balance is tracked. Off: every buy/sell is treated as a contribution/withdrawal. |
| Archived account | Hides the account by default. |

### Account actions (row menu)

- **Edit**, **Import a file**, **Transactions** (list filtered on this account), **Synchronization** settings.
- **Archive / Unarchive**: the account is hidden without losing any data. **Show archived (n)** lets you see them again.
- **Delete**: if the account contains transactions, a second confirmation ("Delete everything") warns that they will be **permanently deleted**. Prefer archiving if in doubt.

### API keys

**API keys** section of an account: key, secret and passphrase (only if the platform requires one). They are encrypted and never shown again; you can **Replace** or **Delete** them. **Only use read-only keys**, never keys with withdrawal or trading rights.

### Account detail (`/dashboard/accounts/:id`)

Indicators (net invested, income, fees, TWR performance), configurable chart (measure Value / Performance %, type Line / Area / Stacked, granularity Auto / Day / Week / Month, period including custom) and the **Positions**, **Recent transactions** and **Synchronization** tabs (provider, automatic or manual mode, last run, last success).

## Brokers page (`/dashboard/brokers`)

List of the brokers you use with their number of accounts, plus **Breakdown by broker** and **Unrealized gains by broker** charts.

### Add a broker (`/dashboard/brokers/add`)

1. **Select a broker** from the list managed by the administrator.
2. Choose the **configuration type**: **Manual** (you enter or import your transactions) or **Synchronized** (automatic retrieval, with an API key and secret).
3. **Add broker**.

The broker detail (`/dashboard/brokers/:id`) shows the same consolidated view as the account detail, with an **Accounts** tab. Removing a broker **deletes all associated transactions** (irreversible).
