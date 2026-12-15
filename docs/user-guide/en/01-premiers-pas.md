# 1. Getting started

## Home page

The home page (`/`) introduces Fihub and offers **Sign in** or **Sign up**. It is only visible when you are not signed in. The footer links to the **Terms** (`/terms`) and **Privacy** (`/privacy`) pages.

## Create an account (`/auth/register`)

1. Fill in **First name**, **Last name** and **Email**.
2. Choose a **Password**, then type it again in **Confirmation**.
   - Between 8 and 64 characters.
   - A strength meter (Weak / Medium / Strong) and suggestions guide you: at least one lowercase letter, one uppercase letter, one digit, 8 characters minimum.
3. Tick **"I accept the Terms of Use & Privacy Policy."** (required).
4. Click **Sign up**. The message "Your account was successfully created." confirms the registration.

Common errors: "Email is already used.", "Password confirmation does not match.", "You must agree to the terms and conditions."

## Sign in (`/auth`)

Enter your email and password, then **Sign in**. On error: "Invalid email or password."

When your session expires, you are sent back to the sign-in page with the message "Your session has expired. Please log in again." Signing in from a new device generates a **New sign-in** notification.

### Single sign-on (SSO)

If your instance administrator has enabled it, the sign-in page shows a **Continue with** button followed by the provider's name (for example your company directory). It sends you to that provider, then brings you back signed in to Fihub.

- If a Fihub account already exists with the same email address, that account is opened.
- Otherwise an account is created with your name and email, provided sign-ups are open.
- Your roles can be set by the provider and are updated at each sign-in.

Possible messages: "No account exists for this email and sign-ups are closed", "Your account has none of the roles allowed to sign in", "Single sign-on has expired, please try again". If in doubt, contact your administrator.

## Forgot password (`/auth/password`)

The reset uses a **verification code sent by email**:

1. Enter your email and click **Send request**.
2. Copy the **Verification code** you received, then **Verify**.
3. If two-factor authentication is enabled on the account, enter the code of your authenticator app (or choose **Use a recovery code**). The email code alone is not enough: someone with access to your mailbox cannot take over your account.
4. Choose a new password and confirm with **Reset**.

If a code has already been sent, the app tells you. If the request has expired, start again from step 1.

## Log out

Use **Log out** in the application menu. You can also close your sessions remotely from **Profile > Sessions** ([chapter 11](11-profil-parametres-notifications.md)).
