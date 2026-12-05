# Test environment

Use a **separate Supabase project** for testing. Orders, accounts and uploads made while testing then never reach the real store.

## 1. Create the test project (about 10 minutes)

1. Open [supabase.com](https://supabase.com), choose **New project**, name it `scootykit-test`, pick the same region as the real project and set a database password.
2. Open **SQL Editor** → **New query**. Paste all of `supabase/SETUP_DATABASE.sql` and press **Run**. This creates the tables, functions, security policies, the `product-images` storage bucket, the 27 categories and a placeholder delivery rate. It stops with an error if the tables already exist.
3. Run `supabase/VERIFY_DATABASE.sql` the same way. Expect 22 tables, 27 categories and 1 settings row.
4. **Authentication → Sign In / Providers → Email:** turn **Confirm email** off. Test project only: keep it on for the real store.
5. **Authentication → URL Configuration:** Site URL `http://localhost:3000`, Redirect URL `http://localhost:3000/auth/confirm`.

## 2. Add the keys

Create a file named `.env.testing.local` next to `package.json`:

```
SK_ENVIRONMENT=test
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=https://<test-project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<test publishable or anon key>
SUPABASE_SERVICE_ROLE_KEY=<test secret or service_role key>
```

Copy the URL and both keys from the **test** project (**Project Settings → API Keys**). Git ignores every `.env*` file except `.env.example`.

Leave `.env.local` as it is, and keep a copy of the real store's values somewhere outside this repository.

## 3. Check, then run

```bash
npm install
npm run test:env -- check          # read-only checks of the test database
npm run test:env -- create-admin   # makes a test admin; the password is saved in .env.testing.local
npm run test:env -- build
npm run test:env -- start          # http://localhost:3000
```

Every `test:env` command stops if the test file points to the same project or uses the same keys as `.env.local`. `check` and `create-admin` also stop if the database holds an order whose customer name does not start with `TEST`.

While testing, **start every customer name with `TEST`**.

After testing, run `npm run build` again before using `npm start`: a build made with `test:env` contains the test project's public address.

## 4. What to test

| # | Flow | Expected |
| - | ---- | -------- |
| 1 | Register, sign out, sign in as a customer | Account page opens |
| 2 | Sign in as the test admin, open `/admin` | Dashboard loads; a customer account is refused |
| 3 | Add a product as a draft, upload images, set price and stock, publish | It appears in the shop |
| 4 | Save the same product a second time | Status and category stay as set |
| 5 | Place a Cash on Delivery order | Confirmation page; stock goes down |
| 6 | Track it with order number and phone | Status timeline shows |
| 7 | Admin: confirm, ship, deliver, mark paid; save twice | Status and payment stay as set |
| 8 | Place a second order, then cancel it | Stock returns once |
| 9 | Import a CSV of draft products | Drafts only; hidden from the shop |

Password reset and confirmation emails need a working email (SMTP) setup and are not covered by this list.
