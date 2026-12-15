# 11. Profile, settings and notifications

## Profile (`/profile`)

### Account
- **Profile picture**: upload, replace or delete (JPEG, PNG, WebP or GIF, 5 MB max).
- **Personal information**: first name and last name.
- **Current session**.
- **Danger zone**: **Delete account** permanently erases the account and all its data.

### Security

#### Two-factor authentication
Protect your account with a code from an authenticator app (Google Authenticator, Microsoft Authenticator, Aegis, 1Password...) in addition to your password. It is optional.

1. **Enable**: a QR code is displayed.
2. Scan it with your authenticator app (or type the key shown below it).
3. Enter the 6-digit code displayed by the app, then **Enable**.
4. **Save the recovery codes**: they are shown only once. Each one lets you log in once if you lose your phone. Copy or download them and keep them somewhere safe.

Once enabled, logging in asks for the code of the app after the password. If you do not have your phone, choose **Use a recovery code**.

- **Regenerate recovery codes** (requires a code from the app): the old ones stop working. Do it when few codes are left.
- **Disable** (requires a code from the app or a recovery code).

If you lose both your phone and your recovery codes, contact the administrator of your Fihub instance.

#### Password
Change your password after verification with a **one-time code**: send the request, enter the code, choose the new password, **Change**. The code is sent by email, or, when two-factor authentication is enabled, it is the code displayed by your authenticator app (no email is sent).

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
