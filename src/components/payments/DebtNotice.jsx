import React, { useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Button } from '../common/Button';
import { paymentService } from '../../services/api';
import { errorReason } from '../../utils/errors';
import { formatAmount } from '../../utils/format';
import { useT } from '../../i18n';
import { usePaymentStart } from './usePaymentStart';

/**
 * What the user owes the platform (users/{uid}.outstandingDebt), with
 * «ادفع المستحقات» (createPayment DEBT_PAYMENT, §20.4). Live: it disappears
 * by itself once the payment is applied. Shows nothing when nothing is owed.
 *
 * `role` picks the line under the amount. `initialAmount` (e.g. a refusal's
 * details.debt) shows it before the live amount arrives.
 */
export const DebtNotice = ({ role, initialAmount = null, style }) => {
    const { t } = useT();
    const [debt, setDebt] = useState(initialAmount);
    const { start, isStarting, error, failure } = usePaymentStart();

    useEffect(() => paymentService.subscribeDebt(setDebt, () => {}), []);

    if (!(debt > 0)) return null;
    const tooLarge = errorReason(failure) === 'PAYMENT_AMOUNT_OUT_OF_RANGE';

    return (
        <div role="alert" style={{
            padding: '14px 16px', borderRadius: 10, display: 'flex', flexDirection: 'column', gap: 10,
            backgroundColor: 'rgba(229,62,62,0.06)', border: '1px solid rgba(229,62,62,0.35)', ...style,
        }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                <AlertCircle size={18} color="var(--color-error)" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                <div>
                    <div style={{ fontWeight: 700, color: 'var(--color-error)' }}>{t('payments.debt.amount', { amount: formatAmount(debt) })}</div>
                    <div className="text-helper" style={{ fontSize: 13 }}>{t(role === 'CARRIER' ? 'payments.debt.hintCarrier' : 'payments.debt.hintShipper')}</div>
                </div>
            </div>
            <Button onClick={() => start({ purpose: 'DEBT_PAYMENT' })} isLoading={isStarting}>{t('payments.debt.pay')}</Button>
            {error && <div style={{ color: 'var(--color-error)', fontSize: 13 }}>{tooLarge ? t('payments.debt.tooLarge') : error}</div>}
        </div>
    );
};
