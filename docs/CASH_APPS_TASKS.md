# Stage 4.3a, apps and website: cash payments and the carrier's commission

For: Mo (mobile app) and Mustafa (website + admin dashboard).
Backend contract: **INTEGRATION.md §20** on the backend branch `feat/payments-cash` (PR #24). Read §20 fully first. The full backend spec is `docs/PAYMENTS_CASH.md` on the same branch.

If something here conflicts with INTEGRATION.md, or is unclear: **stop and ask**. Do not guess.

---

## 1. What changed, in one paragraph

Shippers no longer need a wallet balance. When an offer is accepted, the trip is created, and the **carrier** must pay the platform's commission online (MyFatoorah) before the trip starts. Until it is paid, the trip cannot move past "assigned", and neither side sees the other's phone or the private site details. If the carrier doesn't pay within the time limit, the assignment is cancelled automatically and the shipment goes back to offers. At delivery the shipper pays the carrier the **full agreed price in cash**. No wallet money moves for these trips.

A trip has `paymentMethod: "CASH"`. A trip **without** `paymentMethod` is an old wallet trip and must keep working exactly as today.

---

## 2. Both platforms (Mo: app, Mustafa: website)

### 2.1 Shipper
1. **Accept and counter-offer no longer need a balance.** Remove every "insufficient balance / top up" prompt and check on these two actions.
2. Before accepting, show: «الدفع كاش للناقل عند التسليم: {agreedPrice} ر.س».
3. Trip screen while `commissionStatus` is `DUE`: show «بانتظار تأكيد الناقل» and hide the call button and site details (they are null / not readable anyway).
4. After `TRIP_CONFIRMED` (or `commissionStatus` `PAID` / `WAIVED`): show the trip as today, with phone and site details.
5. On the delivered trip, show: «المبلغ المدفوع كاش للناقل: {agreedPrice} ر.س».
6. **Debt:** if `outstandingDebt > 0`, show the amount and a «ادفع المستحقات» button: `createPayment({ purpose: "DEBT_PAYMENT" })`, then the existing payment flow. Show it on the wallet/account screen and when `SHIPPER_IN_DEBT` is returned.
7. Hide the wallet balance and top-up for shippers. Keep the transaction history.

### 2.2 Carrier
1. After acceptance, while `commissionStatus` is `DUE`, the trip screen shows a card:
   - «عمولة المنصة: {commissionAmount} ر.س»
   - time left until `commissionDueBy` (countdown)
   - button «ادفع العمولة لتأكيد الرحلة»: `createPayment({ purpose: "TRIP_COMMISSION", tripId })`, then open `paymentUrl` with the **existing** payment flow (WebView / return page, `checkPayment`).
   - If `paymentUrl` is null, wait 3 seconds and call again (same open payment is returned).
2. Stage buttons are disabled while `DUE`. If the backend returns `COMMISSION_NOT_PAID`, show its text.
3. After `TRIP_CONFIRMED`: the trip continues as today.
4. **Debt:** same «ادفع المستحقات» button as the shipper, for `CARRIER_IN_DEBT`.
5. On the delivered trip: «استلم المبلغ كاش من صاحب الشحنة: {agreedPrice} ر.س».

### 2.3 Notifications (new types, see INTEGRATION.md §20)
| Type | Opens |
|---|---|
| `COMMISSION_DUE` | the trip screen (carrier) |
| `TRIP_CONFIRMED` | the trip screen (both) |
| `COMMISSION_EXPIRED` | carrier: the trip; shipper: the shipment's offers |

Texts are in INTEGRATION.md. Two of them have a different text for shipper and carrier.

### 2.4 Errors (`details.reason`)
Add the texts from INTEGRATION.md for: `COMMISSION_NOT_PAID`, `COMMISSION_NOT_DUE`, `COMMISSION_EXPIRED`, `SHIPPER_IN_DEBT`, `NO_DEBT`, `COUNTERPARTY_UNAVAILABLE`. Update the texts of `CARRIER_IN_DEBT` and `OFFER_ACCEPTED`.

### 2.5 English
Every new text in Arabic and English, through the language files, as before.

---

## 3. Admin dashboard (Mustafa only)

1. **Trips list and trip page:** show `paymentMethod` and `commissionStatus` (DUE / PAID / WAIVED / REFUND_DUE / REFUNDED), and `commissionAmount`.
2. **Refunds page:** two lists:
   - trips with `commissionStatus: REFUND_DUE`, with a «تم الاسترجاع» action that asks for a note and calls `adminMarkCommissionRefunded({ tripId, note })`;
   - payments with `refundDue: true` (paid but not applied), read-only, with amount, user and date.
   Add a short line on the page: «يتم الاسترجاع يدوياً من لوحة ماي فاتورة، ثم يُسجَّل هنا».
3. **Commission report:** include `COMMISSION_PAYMENT` ledger records (online commissions) as well as the old `COMMISSION_DEDUCTION`.

---

## 4. Out of scope (do not build)
- Online payment of the shipment price, Multi-Vendors, IBAN fields (next stage).
- Account deletion (separate spec coming).
- Removing old wallet code. Old trips must keep working.

---

## 5. How to test

The backend will be deployed to production with payments open to **test accounts only**, and a **short commission time limit** for testing. Use the test cards from MyFatoorah's test environment.

Test, on a real phone (Mo) and a desktop + phone-width browser (Mustafa), in Arabic and English:
1. Shipper accepts with zero balance.
2. Carrier sees the commission card, pays, both get `TRIP_CONFIRMED`, phone and site details appear.
3. Stage buttons refused before payment, work after.
4. Full trip to delivery; cash texts shown; no wallet change.
5. Carrier doesn't pay: after the limit the trip is cancelled, the shipment is back in offers, both get `COMMISSION_EXPIRED`.
6. A shipper in debt sees the debt and can pay it.
7. An old wallet trip still opens and works.
8. (Mustafa) Admin: refund flow and reports.

---

## 6. Report

Before starting: your estimate in days, and any questions.
When done: branch name and preview link / APK, and for every item in sections 2 and 3: done / done differently (how and why) / not done. Then a ✅.
