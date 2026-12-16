# 4a. Bank connections (Enable Banking)

Fihub can automatically import the accounts and transactions of your bank through [Enable Banking](https://enablebanking.com), an aggregator licensed under the European PSD2 directive. This chapter covers the whole process, from creating your application to renewing the consent.

## 1. What "BYOK" means

BYOK stands for *Bring Your Own Key*. Fihub has no contract with Enable Banking on your behalf: **you** create an Enable Banking application and give Fihub its application ID and private key. You stay in control of the access and can revoke it at any time, in Fihub or at Enable Banking.

## 2. Create an Enable Banking account and application

1. Sign up to the [Enable Banking Control Panel](https://enablebanking.com/cp/applications).
2. Click **Register new application** and pick the environment:
   - **Sandbox**: mock banks, ideal to test safely;
   - **Production**: your real banks (the application must be activated by Enable Banking, usually by linking your own accounts).
3. Let Enable Banking **generate the key pair** in the browser, then **download the private key .pem file**. Keep it safe: it cannot be downloaded again.
4. In **Allowed redirect URLs**, register exactly the redirect URL shown (with a copy button) in [Profile → Banks](/profile/bank). It looks like `<Fihub API address>/api/v1/bank/callback`.
5. Confirm, then note the **application ID** (a UUID) shown on the application page.

## 3. Enter the credentials in Fihub (`/profile/bank`)

Open [Profile → Banks](/profile/bank), enter the application ID, upload the `.pem` file (it is read in your browser and only sent to Fihub), choose *Sandbox* or *Production* to match your application, then click **Save**. Fihub checks the credentials with Enable Banking right away.

## 4. Connect a bank

1. Click **Add a bank**.
2. Choose the country, then search your bank in the list.
3. You are redirected to your bank to sign in and grant read access.
4. Back on the **Accounts** page, a message confirms the connection; the accounts and their transactions are imported.

### Which accounts are covered?

Enable Banking relies on the European PSD2 directive, which only requires banks to open **payment accounts** (current accounts).

- **Savings accounts (Livret A, LEP, LDDS…)**: imported only if your bank chooses to expose them. On the bank's consent screen, check that they are offered and selected.
- **Securities accounts (PEA, CTO) and life insurance**: outside PSD2, they cannot be connected. Use the [file import](/help/imports) or a broker sync instead.

## 5. Automatic synchronization

Active connections are synchronized automatically in the background (every 6 hours by default). Duplicates are detected and skipped. You can also start a synchronization right away with the **Sync** button.

Accounts imported from a bank are synchronized **through their bank connection**, not through the "Sync settings" (API keys, addresses) of other accounts. On these accounts, from the **Accounts** list (⋮ menu or ⟳ button) or from the header of the account detail page:

- **Sync now** starts an immediate synchronization of the connection (all the accounts of that bank);
- **Bank connection** shows the bank, the connection status, the consent expiry date and the last synchronization, with a **Manage connection** link to `/profile/bank` (renewal, deletion).

Every synchronization (manual, automatic, or the initial one right after connecting) is listed in the **Synchronization history** of each linked account: **Sync** tab of the account page, **Synchronization history** link of the "Bank connection" dialog, or the **Sync history** page (provider "Enable Banking"). It shows the date, duration, status, imported and duplicate counts, and the error if any.

## 5a. Automatic classification of the transactions

At each synchronization, Fihub classifies the imported bank transactions:

- **Interest** (`INTEREST`): ISO 20022 bank transaction code of the interest family (`…-INTR`) or a label containing "intérêts", "interets", "interest" or "rémunération". Debit interest is classified as a fee.
- **Fees** (`FEE`): code `CHRG`, `FEES` or `COMM`, or a label containing "frais", "commission", "cotisation", "agios" or "fee".
- **Internal transfers** (`TRANSFER_OUT` / `TRANSFER_IN`): a debit and a credit of the same amount and currency between two of your accounts, at most 3 days apart (or whose counterparty IBAN is one of your accounts). Both legs are linked: the transaction page offers "Open the other leg of the transfer". They count neither as income nor as expenses.
- Otherwise **Deposit** (`DEPOSIT`, money in) or **Withdrawal** (`WITHDRAWAL`, money out).

The page of a bank transaction also shows the counterparty, its IBAN, the bank transaction code, the merchant category code (MCC) and the raw remittance information; the notes stay a readable label.

**Fix the type**: edit the transaction ("Edit" or "Change the type") and pick another type. The type becomes "Type edited" and is never recomputed by the synchronization again; automatically classified transactions show "Auto-classified".

**Dashboard**: the "Bank cash flow" card of the overview shows, over 12 months, the monthly income, expenses and net of your bank accounts, converted into your analysis currency. Internal transfers are excluded, interest counts as income (and also appears in "Dividends & interest"), fees as expenses. Without a bank account, the card offers to connect a bank.

## 6. Consent expiry (PSD2)

PSD2 limits how long an account access consent lasts: **between 90 and 180 days** depending on the bank. The expiry date of each connection is shown ("expires in N d").

Fihub notifies you **14 days, 7 days and 1 day** before the expiry, then when the consent has expired. A banner with a **Reconnect** button is also shown at the top of the app.

## 7. Renew the consent

Click **Reconnect** in the banner or **Renew** in the connection list: you go through your bank's authentication again and a new consent period starts. Your accounts and history are kept.

## 8. Revoke or delete

- **Deleting a connection** revokes the session at Enable Banking. Imported accounts and transactions are kept; tick "Archive the accounts" to hide them.
- **Removing the credentials** erases your application ID and key from Fihub.
- You can also revoke the access from the Enable Banking Control Panel or from your bank.

## 9. Troubleshooting

- `bank-credentials-invalid`: Enable Banking rejects the application ID or the key. Check that the key belongs to the application and that the environment (sandbox/production) is right.
- `bank-credentials-missing`: no credentials saved; enter them in Profile → Banks.
- `bank-private-key-invalid`: the file is not a valid PEM private key (it must start with `-----BEGIN PRIVATE KEY-----` or `-----BEGIN RSA PRIVATE KEY-----`).
- `bank-environment-invalid`: choose "Sandbox" or "Production".
- `bank-session-expired`: the consent has expired; renew the connection.
- `bank-state-invalid`: the return from the bank took too long (over 15 minutes) or was already used; start again.
- `bank-country-invalid` / `bank-aspsp-invalid`: unknown country or bank; pick them from the list.
- Error 503: Enable Banking or the bank is temporarily unavailable; try again later.
- Redirect error at Enable Banking: the registered redirect URL does not exactly match the one shown in Profile → Banks.

## 10. Security

Your private key is encrypted (AES-256-GCM) before being stored and is **never displayed again**: Fihub only shows the application ID and a partial fingerprint. The access granted by the bank is **read-only**: no payment can be initiated. Your bank credentials are only entered on your bank's website, never in Fihub.
