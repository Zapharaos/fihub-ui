# 7. Automatic synchronization

Synchronization automatically retrieves the transactions of an account.

## Sources

| Source | What you need to provide |
|---|---|
| Binance | **Read-only** API keys of the account ("API keys" section) |
| Bitcoin | Public addresses (`bc1…`, `1…` or `3…`) |
| Ethereum | Public addresses (`0x…`) |
| Bank | Offered depending on the server configuration |

A source may be marked "Unavailable for now" if the server does not support it yet, and only sources compatible with the account type are offered.

> **Never** enter a private key or a recovery phrase: only public addresses are needed. An API key with trading or withdrawal rights is rejected.

## Configure (account menu > Synchronization)

**Settings** tab:
1. Choose the **Source**.
2. Add the addresses (**Add** button) or check that the API keys are configured (**Manage API keys**).
3. Tick **Automatic sync on** (every few hours) if you wish.
4. **Test connection**, then save.
5. **Sync now** starts an immediate run.

**History** tab (date, manual/automatic trigger, status, imported, duplicates) and **Balances** tab (known quantities per asset).

**Disable sync** keeps the transactions already imported.

## Sync history (`/dashboard/sync`)

Indicators (runs, success rate, failures, synchronized accounts), filters (accounts, status, trigger, provider, error, period) and the list of runs. A run's detail (`/dashboard/sync/:id`) shows the timeline (queued, started, finished), the durations, the transactions created and the duplicates skipped.

Statuses: Pending, Running, Succeeded, Failed. Network, rate-limit and source errors are **retried automatically**. After several consecutive failures, a "Synchronization failing" alert may be sent to you (see Settings > Alerts).
