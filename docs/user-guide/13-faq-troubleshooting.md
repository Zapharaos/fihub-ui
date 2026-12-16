# 13. FAQ and troubleshooting

**I can't add a transaction: "No account".**
First create an account in **Accounts > Add an account**.

**My asset doesn't show up in the search.**
Try the symbol, the name or the ISIN. Otherwise use **Create an asset** in the picker.

**An asset is valued at its purchase price / "No market price".**
No market data exists for it. Open its page and enter **Manual prices**, or try **Refresh prices**.

**The dashboard isn't up to date after an import.**
The history computation is asynchronous: wait for "Up to date as of …" or click **Recompute**.

**The import says "The file format was not recognized".**
Choose the **Generic** format and specify the columns in the **Columns** step.

**"The preview expired (30 min)".**
Start the import again by uploading the file again.

**I imported the wrong file.**
**Imports** > the relevant row > **Cancel the import**: all transactions from that file are deleted.

**Synchronization fails: "The API key has trading or withdrawal rights".**
Create a new **read-only** key on the platform, then **Replace the keys** in the account.

**"A sync is already running".**
Wait for the run to finish (see **Sync history**).

**The tax figures look wrong to me.**
Check the type and opening date of your accounts, and read the **Data quality warnings**.

**"Too Many Requests" (429).**
Wait a few moments before trying again.

**"Your session has expired".**
Sign in again; your data is not lost.

**How do I hide my amounts while sharing my screen?**
**Settings > Hide all amounts**.

**How do I delete my account?**
**Profile > Account > Danger zone > Delete account** (permanent).

## Tips
- **Ctrl/Cmd + K** or **/** to reach any page.
- **Add and continue** to enter several transactions in a row.
- Archive a closed account rather than deleting it: its history stays in your performance.
- Give your assets **custom names** for more readable lists.
