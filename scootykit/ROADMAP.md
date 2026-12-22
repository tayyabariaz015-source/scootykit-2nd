# Roadmap

Every step that touches production needs the owner's explicit approval. That covers the database, deploys, turning protection off, turning ordering on, and allowing indexing.

## 1. Before the public launch (in this order)

1. **Migration 05 to production: database done** (applied by the owner on 2026-12-22). The app for it is not on `main` yet, and `main` (41a63da) does not work with the new database, so it must not be deployed. The order of the remaining steps, with a rollback for each, is in `RELEASE_PLAN.md` (kept next to `AUDIT_REPORT.md`, outside the repo).
2. **Migration 06 to production.** After 05 has been verified, follow `supabase/MIGRATIONS.md`. Then merge `phase3-admin-backend` the same way.
3. **Owner decisions.** The launch can't happen without these:
   - selling prices and stock for each product;
   - photo rights (own or licensed) for every published image;
   - return, shipping, privacy and terms texts;
   - business contact details (phone, WhatsApp, email, address);
   - delivery charges by city/province;
   - payment methods (COD; bank transfer details if used).
4. **Launch switches**, each one approved separately:
   - turn ordering on (Admin → Settings);
   - remove the deployment protection;
   - set `SK_ALLOW_INDEXING=1`;
   - archive the test product.

## 2. Waiting for an owner decision

- **Staff roles** (owner / manager / packer). See `docs/ADMIN_ROLES_PROPOSAL.md`. Today every admin has full rights.
- **Email sender** for order emails, and which emails to send.
- **Analytics ID** (`NEXT_PUBLIC_GA_ID`) and the Google Search Console token (`SK_GSC_VERIFICATION`).

## 3. Next improvements (not started)

- Order emails to customers (confirmation, shipped, delivered), once the sender is chosen.
- Courier integration (booking and live tracking), once the courier is chosen.
- An export of all orders in a date range, with line items, for the accountant. Today's CSV is a summary.
- Merging a guest's earlier orders into an account, with a confirmation step. Today they are only shown as a hint.
- Bulk price update, using the same check-then-apply pattern as bulk stock.
- A tool to fix SKUs that were already shared before migration 06. Today they are listed and fixed by hand.
