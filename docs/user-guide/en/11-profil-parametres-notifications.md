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
- **Notification settings**: link to the page that gathers channels, alerts, delivery rules and recaps (see below).

A "Settings saved." confirmation appears after each change.

## Notification settings (`/settings/notifications`)

Open it from **Settings** or the **Notification settings** button of the Notifications page. Notifications always appear in Fihub; this page decides what is raised and whether it also goes elsewhere. It has four tabs, and every change is saved immediately.

### Channels tab
A channel is a place outside Fihub where you receive notifications. Add one here first, then pick what it receives in the **Delivery** and **Recaps** tabs. **Create** opens a form:

- **Where to send**: **Email** (your account address), **Discord**, **Slack** or **Webhook** (any service that accepts a JSON POST). The type cannot change once the channel exists.
- **Channel name**: to recognise it, for example "Personal Discord".
- **Webhook address** (not for email): an `https` address. In Discord: channel settings > Integrations > Webhooks > New webhook. In Slack: create an *Incoming Webhook*. The address is encrypted and never shown in full again; leave the field empty when editing to keep it.
- **Sender name** and **Sender image** (not for email): Fihub and the Fihub icon by default.
- **Active**: pauses the channel without deleting it.

**Test** sends a test message, from the form (even before saving) or from the list.

A webhook receives, for each notification, a JSON shaped like `{"type", "title", "text", "data", "created_at", "username", "icon_url"}`.

### Alerts tab
Turn each alert on or off: **Strong moves** (with the **daily move threshold**, 0 to 100%), **Broken synchronization**, **Missing prices**, **Expiring bank consent**. An alert turned off is never raised, neither in the app nor on your channels.

### Delivery tab
A table crosses notifications (rows) and your channels (columns). Each cell is **Off**, **Instant**, **Daily** or **Weekly**.

- **All notifications** sets a channel's default; without a rule a channel receives nothing.
- Expand a **category** (Security, Synchronization, Portfolio alerts, Bank connections, Portfolio analysis) to set each **event**.
- **Inherit** follows the row above; the most specific choice wins (event, then category, then all).
- **Instant** usually arrives within a minute. **Daily** groups everything in one summary sent every day at 8:00 (UTC), **Weekly** on Monday at 8:00 (UTC).
- Rows of an alert turned off in the Alerts tab are greyed out: it is never raised.

Recaps are not in this table: they have their own tab.

### Recaps tab
Optional summaries (off by default) of how your portfolio did:

- **Daily recap**: every morning, the day before.
- **Weekly recap**: every Monday, the previous week (Monday to Sunday).
- **Monthly recap**: on the 1st of each month, the previous month.
- **Yearly recap**: on January 1, the previous year.

For each one: the switch turns it on, and the list next to it picks one channel where it is also sent (**In the app only** by default). A recap only goes to the channel picked here, whatever the Delivery tab says.

In the app, a recap shows the portfolio value at the end of the period, its change excluding deposits and withdrawals, and the best and worst position. The message sent to a channel is short (value, change, top position) and ends with a link that opens the dashboard on that period for the details. On the Notifications page, **View details** opens the same view.

> Notification emails can be turned off by your instance administrator. Sign-in and password reset codes are always sent.

## Notifications (`/notifications`)

The menu badge shows the number of unread notifications. You can filter **Unread only**, **Mark as read**, **Mark all as read** or **Delete**.

Types: new sign-in, password changed, email address changed, two-factor authentication enabled or disabled, recovery code used, broker linked, MCP token created, synchronization finished or failed, strong move (portfolio or asset), missing price, expiring bank consent, critical analysis signal, daily, weekly, monthly and yearly recaps.

> If you receive "New sign-in", "Password changed", "Email address changed", "Recovery code used" or "MCP token created" without being behind it, change your password and revoke your sessions and tokens.
