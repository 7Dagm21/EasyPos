# EasyPOS: Authentication and Accounts

The backend is in `backend/apps/accounts/` (DRF ViewSets, SimpleJWT). The pages are in `frontend/src/routes/(auth)/` and `frontend/src/routes/settings/`. There are no demo accounts: everyone signs up or is added by their store.

## 1. Endpoints

All paths start with `/api/auth/`.

| Path | Method | Purpose |
| :--- | :--- | :--- |
| `register/` | POST | Create an unverified account and email a 6-digit code |
| `verify-otp/` | POST | Confirm the code and create the owner's store |
| `resend-otp/` | POST | Send a new code |
| `jwt/create/` | POST | Sign in with a username or email; returns `access`, `refresh`, and `user` |
| `jwt/refresh/` | POST | Get a new access token |
| `logout/` | POST | End the session of the given refresh token |
| `forgot-password/`, `reset-password/` | POST | Email a reset link; set the new password |
| `profile/` | GET, PATCH | The signed-in user; only `full_name` can be changed |
| `email/` | POST, DELETE | Start or cancel an email change (needs the current password) |
| `email/confirm/`, `email/resend/` | POST | Confirm the new email; send its code again |
| `change-password/` | POST | Change the password; returns new tokens |
| `workspace/` | GET, POST, PATCH | The user's store; POST is for people without one |
| `workspace/members/` | GET, POST | List and add members |
| `workspace/members/<id>/` | GET, PATCH, DELETE | See, change the role of, or remove a member |

## 2. Rules

- **Codes** are stored hashed, last 5 minutes, work once, and lock after 5 wrong attempts. A new code can be sent every 60 seconds.
- **Mistyped sign-up email:** signing up again with the same username and password corrects an account that isn't verified yet.
- **Email changes:** the new address is kept as `pending_email` and replaces the old one only when its code is confirmed.
- **Sessions:** access tokens last 30 minutes and refresh tokens 7 days. A password change or reset invalidates every earlier token. Signing out or being removed from a store blacklists the refresh token.
- **Limits:** 10 sign-in attempts a minute per account and address, 5 reset emails an hour per account and address, 60 signed-out requests a minute per address, and 10 password or code checks a minute per signed-in user. Rates are in `settings.REST_FRAMEWORK`.
- **Privacy:** verification, resend, and forgot-password answer the same way for unknown emails. Sign-up does say when a username or email is taken.

## 3. Stores and roles

A user belongs to one store through `WorkspaceMembership`, the only place their role is stored. Store data is always filtered with `get_user_workspace(request.user)`.

- **Owner:** everything, including store details and all members.
- **Manager:** products, stock, daily sales, and cashiers.
- **Cashier:** checkout, and viewing products and stock.

## 4. Local development

- **Email** is printed in the `runserver` output by default. Set the `EMAIL_*` variables to send it.
- **Codes on screen:** `docker-compose.dev.yml` sets `OTP_SHOW_IN_RESPONSE=True`. It is ignored unless `DJANGO_DEBUG=True` and the console email backend are both active.
- **Sample products:** sign up in the app, then run `python manage.py seed_data --username <your username>`.
- **Tests:** `python manage.py test tests` covers accounts in `test_auth.py`, `test_team.py`, and `test_dev_otp.py`.

## 5. Known limits

- After signing out, an access token still works until it expires, up to 30 minutes.
- Request limits are counted per server process, so with two Gunicorn workers the real limit can be twice as high.
- A removed member's username and email stay reserved, because their past sales are kept.
