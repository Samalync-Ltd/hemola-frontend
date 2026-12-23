import { t } from '../i18n';

// The backend writes a transaction's `description` in English
// (hemooltak-backend functions/src/money.ts, wallet.ts, cancellation.ts).
// The ones it writes itself are shown in the user's language; anything else
// (e.g. a note an admin typed) is shown exactly as written.
const KNOWN = {
    'Platform commission, withheld from the settlement.': 'wallet.description.commissionWithheld',
    'Outstanding debt recovered from the settlement.': 'wallet.description.debtFromSettlement',
    'Outstanding debt cleared from a top-up.': 'wallet.description.debtFromTopUp',
    'Withdrawal paid out.': 'wallet.description.withdrawalPaid',
    'Payment for a delivered shipment.': 'wallet.description.shipmentPayment',
    'Trip commission paid online.': 'wallet.description.commissionPaidOnline',
    'Debt paid online.': 'wallet.description.debtPaidOnline',
    'Cancellation commission (shipper cancelled after the trip was confirmed).': 'wallet.description.shipperCancelledConfirmed',
};
const CANCELLATION = /^Cancellation commission \((shipper|carrier) cancelled after assignment\)\.$/i;

export const transactionDescription = (description) => {
    if (!description) return '-';
    if (KNOWN[description]) return t(KNOWN[description]);
    const cancellation = description.match(CANCELLATION);
    if (cancellation) {
        return t('wallet.description.cancellationCommission', { who: t(`wallet.description.${cancellation[1].toLowerCase()}`) });
    }
    return description;
};

/**
 * For a record with amount 0 — money that never passed through the wallet —
 * the line to show instead of an amount; null for an ordinary movement.
 * (§8: a commission withheld from a settlement; §20.2: a commission or debt
 * paid online, or a cancellation commission added to what is owed.)
 */
export const transactionNote = (tx, amount = (n) => n) => {
    if (tx.amount !== 0) return null;
    if (tx.withheld) return t('wallet.withheldFromDue', { amount: amount(tx.withheld) });
    const paid = tx.commissionPaid ?? tx.debtPaid;
    if (paid) return t('wallet.paidOnline', { amount: amount(paid) });
    if (tx.addedToDebt) return t('wallet.addedToDues', { amount: amount(tx.addedToDebt) });
    return null;
};
