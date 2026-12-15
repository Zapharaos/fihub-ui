# 11. Profile, settings and notifications

## Profile (`/profile`)

### Account
- **Profile picture**: upload, replace or delete (JPEG, PNG, WebP or GIF, 5 MB max).
- **Personal information**: first name and last name. The email is shown here but changes from **Security**.
- **Current session**.
- **Danger zone**: **Delete account** permanently erases the account and all its data.

### Security

One row per setting: email address, password, two-factor authentication and, once it is enabled, recovery codes. Changing the email or the password and enabling two-factor authentication open their own page, in steps.

#### Two-factor authentication
Protect your account with a code from an authenticator app (Google Authenticator, Microsoft Authenticator, Aegis, 1Password...) in addition to your password. It is optional.

1. **Enable** opens a page in two steps. Step 1, **Link your app**: a QR code is displayed.
2. Scan it with your authenticator app (or type the key shown below it).
3. Enter the 6-digit code displayed by the app, then **Enable**.
4. Step 2, **Save the recovery codes**: they are shown only once. Each one lets you log in once if you lose your phone. Copy or download them and keep them somewhere safe.

Once enabled, logging in asks for the code of the app after the password. If you do not have your phone, choose **Use a recovery code**.

- **Recovery codes** > **Regenerate** (requires a code from the app): the old ones stop working. Do it when few codes are left.
- **Disable** (requires a code from the app or a recovery code).

If you lose both your phone and your recovery codes, contact the administrator of your Fihub instance.

#### Email address
**Change** opens a page in three steps:
1. **Verification**: with two-factor authentication enabled, enter the code of your authenticator app. Otherwise, click **Send me a code by email** (sent to your current address) and enter it.
2. **New address**: enter it, then **Send a code**: a code is sent to the new address.
3. **Confirmation**: enter that code. The email changes and a **Email address changed** notification is created.

#### Password
**Change** opens a page in two steps:
1. **Verification**: with two-factor authentication enabled, enter the code of your authenticator app (no email is sent). Otherwise, click **Send me a code by email** and enter the code received.
2. **New password**: choose it and confirm it, then **Change**.

### Sessions
List of connected devices (sign-in date, last activity). **Revoke** a session or **Sign out other sessions**.

### MCP
Personal access tokens to connect an MCP client to your data:
1. **Create a token**: name and expiration in days (empty or 0 = no expiration).
2. **Copy it immediately**: it will not be shown again.
3. Add it as an `Authorization: Bearer <token>` header in your client's configuration.

Each token shows its status (Active, Expired, Revoked), its creation date and its last use. **Revoke** any token you no longer need.

## Settings (`/settings`)

- **Appearance**: language and theme **Light / Dark / System**. Available languages: French, English, Spanish, Italian, Arabic, Chinese, Korean, Russian, Hindi, Swahili.
- **Date format** (on this device): depending on the language, Day/Month/Year, Month/Day/Year, ISO (Year-Month-Day), Long.
- **Analysis currency**: all amounts are converted into this currency for statistics.
- **Hide all amounts**.
- **Alerts**: daily change threshold (0 to 100%) and toggle for each alert: strong moves, failing synchronization, missing prices, expiring bank consent.

A "Settings saved." confirmation appears after each change.

## Notifications (`/notifications`)

The menu badge shows the number of unread notifications. You can filter **Unread only**, **Mark as read**, **Mark all as read** or **Delete**.

Types: new sign-in, password changed, broker linked, MCP token created, synchronization finished or failed, strong move (portfolio or asset), missing price, expiring bank consent, critical analysis signal.

> If you receive "New sign-in", "Password changed" or "MCP token created" without being behind it, change your password and revoke your sessions and tokens.
