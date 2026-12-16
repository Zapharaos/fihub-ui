# 6. File imports

## Import wizard (`/dashboard/imports/new`)

Reachable through **Import a file** (Imports page, transaction list or an account's menu). Four steps:

### 1. File
- **Target account** (create one first if needed).
- **Format**: **Automatic detection** recognizes known exports; **Generic** lets you specify the columns yourself. Formats marked "not validated" are offered but not yet well tested. A **Download the template** link provides a sample file.
- **File**: CSV or XLSX, 10 MiB maximum, 50,000 rows maximum. Drag and drop or click to choose.

### 2. Columns (generic or unrecognized format)
Map each piece of information to a column of the file. Required: **Date**, **Symbol**, **Quantity**. Also: operation type, ISIN, total amount, unit price, currency, fees, fee currency, unique identifier, notes.
- **Date format**: "auto" or a Go layout (e.g. `02/01/2006` for DD/MM/YYYY).
- **Decimal separator**, **Default type**, **Default currency**.
- **Type mapping**: map the values of your "type" column (e.g. "Achat", "BUY") to Fihub types.

### 3. Preview
Each row has a **New**, **Duplicate** or **Error** status (with the reason: invalid date, missing quantity, invalid ISIN, duplicate within the file…). The summary also shows the **Assets to create**. Filter by status, tick/untick rows or use **Include all / Exclude all**, then **Import n transaction(s)**.

> The preview expires after **30 minutes**: after that, upload the file again.

### 4. Result
Number of transactions imported, excluded, duplicates, errors and assets created, with **See the transactions**.

## Import history (`/dashboard/imports`)

This page is no longer in the menu: you reach it from the import wizard (back button / end of import).

List of your imports (date, account, file, format). **Cancel the import** permanently deletes all transactions created from that file: handy to fix a wrong import and start over.

## Tips
- Duplicates are detected: re-importing the same file does not add duplicate transactions. Map the **Unique identifier** column if your export provides one.
- Import one file per account.
