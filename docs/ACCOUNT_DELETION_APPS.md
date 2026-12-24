# Account deletion: app and website buttons

For: Mo (mobile app) and Mustafa (website + admin).
Backend contract: **INTEGRATION.md §21** (branch `feat/account-deletion`, PR #26). Read §21 fully first. The backend is not deployed yet; build against the contract and test end to end once it's live.

If something here conflicts with INTEGRATION.md, or is unclear: **stop and ask**.

---

## 1. Why
Apple and Google reject apps that let users create an account but not delete it from inside the app. Google also needs a web page where a user can delete their account. Deletion removes the user's personal data; trip and payment records stay without it.

## 2. App and website (shipper and carrier)

1. **Where:** account / profile screen, a red «حذف الحساب» button at the bottom, below sign-out. Signed-in users only.
2. **Confirmation dialog:**
   - Title: «حذف الحساب نهائياً»
   - Text: «سيتم حذف حسابك وبياناتك الشخصية نهائياً ولا يمكن التراجع. تبقى سجلات الرحلات والمدفوعات بدون بياناتك الشخصية.»
   - Buttons: «حذف نهائياً» (red) and «إلغاء».
3. **Re-enter password:** «أدخل كلمة المرور لتأكيد الحذف». Sign in again as §21 describes (email users and phone users), then immediately call `deleteMyAccount({ confirm: "DELETE" })`.
4. **Success:** sign out locally, clear saved data and push token, show «تم حذف حسابك.», go to the landing / login screen.
5. **Refused with `ACCOUNT_DELETE_BLOCKED`:** show the message and, under it, one line per item in `details.blockers` (texts in §21.3). Nothing is deleted.
6. **`REAUTH_REQUIRED`:** show its text and ask for the password again.
7. **Network error or timeout:** offer «إعادة المحاولة», which calls again with the same input (§21 says it continues safely).
8. **Other users:** a deleted user's name shows as «مستخدم محذوف» (comes from the backend). When a trip's phone is `null`, hide the call button.
9. Arabic and English, through the language files.

## 3. Website only (Mustafa)
1. A page at `https://hemooltak-sa.com/account/delete`. If not signed in, go to login and come back. Then the same flow as section 2. This URL goes on the Google Play listing.
2. **Admin:** users with `deleted: true` show «مستخدم محذوف» with a "deleted" badge and the deletion date, and no actions (no approve, suspend, etc.).

## 4. Out of scope
- Undo, waiting period, or admin deleting on someone's behalf.
- Any backend change.

## 5. Test (once the backend is live)
1. A test account with nothing open: deleted, signed out, can't sign in again, can register again with the same email and phone.
2. An account with an open item (e.g. an active trip): refused, the list shows the right lines.
3. Old sign-in: `REAUTH_REQUIRED` handled.
4. A completed trip of a deleted user, seen by the other side: name «مستخدم محذوف», no call button.

## 6. Report
Branch and preview link / APK, and for every item: done / done differently (how and why) / not done. Then a ✅.
