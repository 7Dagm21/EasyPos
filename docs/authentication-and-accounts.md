# EasyPOS: Authentication and Accounts

The backend is in `backend/apps/accounts/` (DRF ViewSets, SimpleJWT). The pages are in `frontend/src/routes/(auth)/` and `frontend/src/routes/settings/`. There are no demo accounts: everyone signs up or is added by their store.

## 1. Endpoints

All paths start with `/api/auth/`.

| Path | Method | Purpose |
| :--- | :--- | :--- |
| `register/` | POST | Create an account and its store, and sign in |
| `jwt/create/` | POST | Sign in with a username, email, or phone number; returns `access`, `refresh`, and `user`, or a `challenge` when a code is needed too |
| `login-otp/`, `login-otp/resend/` | POST | Finish signing in with the challenge and the code; send another code |
| `jwt/refresh/` | POST | Get a new access token |
| `logout/` | POST | End the session of the given refresh token |
| `forgot-password/`, `reset-password/` | POST | Email a reset link; set the new password |
| `profile/` | GET, PATCH | The signed-in user; only `full_name` can be changed |
| `email/` | POST, DELETE | Start or cancel an email change (needs the current password) |
| `email/confirm/`, `email/resend/` | POST | Confirm the new email; send its code again |
| `phone/` | POST | Change or remove the phone number (needs the current password) |
| `login-methods/` | PATCH | Turn sign-in by `username`, `email`, or `phone` on or off |
| `otp/`, `otp/confirm/` | POST | Text a code to the phone; confirm it to turn on sign-in codes |
| `otp/disable/` | POST | Turn sign-in codes off (needs the current password) |
| `change-password/` | POST | Change the password; returns new tokens |
| `workspaces/` | GET, POST | List the user's stores; create one, owned by the user, and open it |
| `workspaces/overview/?days=1` | GET | People and sales across the stores the user owns or manages, for 1, 7, or 30 days |
| `workspaces/<id>/` | GET, PATCH | One store's details; only its owner edits them |
| `workspaces/<id>/members/` | GET | The people in one of the user's stores (owner and managers) |
| `workspaces/<id>/open/` | POST | Switch to the store |
| `workspace/members/` | GET, POST | List and add members of the open store |
| `workspace/members/<id>/` | GET, PATCH, DELETE | See, edit, or remove a member (`role`, `full_name`, `email`, `phone`) |
| `workspace/members/<id>/deactivate/`, `activate/` | POST | Block a member from signing in; let them back in |
| `workspace/members/<id>/history/` | GET | What happened to the account, newest first, 10 a page |

## 2. Rules

- **Codes** are stored hashed, last 5 minutes, work once, and lock after 5 wrong attempts. A new code can be sent every 60 seconds.
- **Sign-in codes are optional** and off by default. Turning them on needs a phone number and a code sent to it. Changing the number turns them off, which is also how an owner or manager helps someone who lost their phone. For the owner's own account, a Django admin can clear `otp_enabled`.
- **Ways to sign in:** each person chooses which of username, email, and phone work for them. At least one usable way always stays on.
- **Phone numbers** are stored like `+251911223344` and belong to one account. `0911223344` is read as Ethiopian.
- **Deactivated members** lose that store at once but keep their role. If it is their only store, they are signed out and can't sign in or reset their password.
- **History** is kept in Django's admin log (`LogEntry`). Owners and managers see it for the people they manage and for themselves.
- **Email changes:** the new address is kept as `pending_email` and replaces the old one only when its code is confirmed.
- **Sessions:** access tokens last 30 minutes and refresh tokens 7 days. A password change or reset invalidates every earlier token. Signing out, being deactivated, or being removed from a store blacklists the refresh token.
- **Limits:** 10 sign-in attempts a minute per account and address, 5 reset emails an hour per account and address, 60 signed-out requests a minute per address, and 10 password or code checks a minute per signed-in user. Rates are in `settings.REST_FRAMEWORK`.
- **Privacy:** forgot-password answers the same way for unknown emails. Sign-up does say when a username or email is taken.

## 3. Stores and roles

A user belongs to one or more stores through `WorkspaceMembership`, the only place their role is stored. One store is open at a time (`UserProfile.active_workspace`), on all of their devices. Owners and managers can create more stores and own the ones they create. A store controls only its own membership: deactivating someone there leaves their other stores alone, and people with several stores edit their own details. Store data is always filtered with `get_user_workspace(request.user)`.

- **Owner:** everything, including store details and all members.
- **Manager:** products, stock, daily sales, and cashiers.
- **Cashier:** checkout, and viewing products and stock.

## 4. Local development

- **Email** is printed in the `runserver` output by default. Set `EMAIL_HOST_USER` and `EMAIL_HOST_PASSWORD` to send it.
- **Text messages** are printed in the `runserver` output until `SMS_GATEWAY_URL` and `SMS_GATEWAY_TOKEN` are set. Each message is then POSTed as `{"to": "+251...", "message": "..."}` with the token as a Bearer header. Without a gateway, sign-in codes can't be turned on in production.
- **Codes on screen:** `docker-compose.dev.yml` sets `OTP_SHOW_IN_RESPONSE=True`. It is ignored unless `DJANGO_DEBUG=True` is on and codes are printed instead of delivered.
- **Sample products:** sign up in the app, then run `python manage.py seed_data --username <your username>`.
- **Tests:** `python manage.py test tests` covers accounts in `test_auth.py`, `test_sign_in_options.py`, `test_team.py`, and `test_dev_otp.py`.

## 5. Known limits

- Sign-up doesn't confirm the email address, so a mistyped one can't receive password resets until it is corrected in Profile. Changing an email does need a code.
- The SMS gateway format is generic and hasn't been tried with a real provider.
- After signing out, an access token still works until it expires, up to 30 minutes.
- Request limits are counted per server process, so with two Gunicorn workers the real limit can be twice as high.
- A removed member's username and email stay reserved, because their past sales are kept.
