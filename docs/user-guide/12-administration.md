# 12. Administration (`/dashboard/admin`)

Only visible to accounts with the matching permissions; each section only appears if you have its permission.

- **Overview**: tiles linking to the sections available to you.
- **Brokers** (`admin.brokers.list`): create, edit (name, image, **Disabled** status to stop users from interacting with it) or delete a broker. Deleting a broker deletes all its transactions.
- **Roles** (`admin.roles.*`): create and edit roles by selecting their permissions (value, scope, description), up to a maximum number of permissions per role.
- **Users** (`admin.users.*`): view users and edit their roles.
- **Audit** (`admin.audit.list`): **History** (every action, filterable by search, event type, status and period), **Suspicious sign-ins** (country different from the previous session) and **Countries** (sign-ins per country).
- **Sync monitoring** (`front.admin.sync`): health of every user's synchronizations over a window of days (runs, success rate, failures, in progress, average duration, imported transactions, breakdown per day, per provider and per error).
- **E-mails** (`admin.settings.read`, editing with `admin.settings.update`): turn notification e-mails on or off (sign-in and password-reset codes are always sent), choose the provider (SendGrid or Brevo), the sender name and address and the API key (encrypted, never shown again). Values saved here override the server configuration. A box shows the provider actually in use, where the settings come from and the environment (outside production, e-mails are only logged). **Send a test e-mail** sends one to your own address.
- **Single sign-on** (`admin.settings.update`): connect an OpenID Connect provider (Authelia, Keycloak, tinyauth...). Fill in the sign-in button name and icon, the issuer URL, the client ID and secret, and the redirect URL (`…/api/v1/auth/oidc/callback`, which must also be registered with the provider). The **Roles** section can restrict sign-in to some provider roles, grant the superadmin role and map provider roles to Fihub roles, synchronized at each sign-in.

A page you lack the permission for shows "You do not have permission to access this page."
