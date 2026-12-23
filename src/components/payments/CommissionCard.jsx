import React, { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { Button } from '../common/Button';
import { formatAmount } from '../../utils/format';
import { formatCountdown } from '../../utils/cash';
import { useT } from '../../i18n';
import { usePaymentStart } from './usePaymentStart';

/**
 * The carrier's card while a cash trip's commission is DUE (§20.1): the
 * amount, the time left until commissionDueBy, and the pay button
 * (createPayment TRIP_COMMISSION). Paying twice is safe: the backend gives
 * the open payment back.
 */
export const CommissionCard = ({ trip }) => {
    const { t, rich } = useT();
    const [now, setNow] = useState(() => Date.now());
    const { start, isStarting, error } = usePaymentStart();

    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    const left = trip.commissionDueBy ? formatCountdown(trip.commissionDueBy, now) : null;
    const expired = trip.commissionDueBy && !left;

    return (
        <div role="region" aria-label={t('payments.commission.pay')} style={{
            padding: 20, borderRadius: 12, display: 'flex', flexDirection: 'column', gap: 12,
            backgroundColor: 'rgba(255,122,41,0.08)', border: '1px solid rgba(255,122,41,0.45)',
        }}>
            <div style={{ fontSize: 20, fontWeight: 800 }}>{t('payments.commission.title', { amount: formatAmount(trip.commissionAmount) })}</div>
            {left && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                    <Timer size={18} aria-hidden="true" />
                    <span>{rich('payments.commission.timeLeft', { time: <span dir="ltr" style={{ fontVariantNumeric: 'tabular-nums' }}>{left}</span> })}</span>
                </div>
            )}
            {expired ? (
                <div style={{ color: 'var(--color-error)', fontWeight: 600 }}>{t('payments.commission.expired')}</div>
            ) : (<>
                <Button size="lg" style={{ width: '100%' }} onClick={() => start({ purpose: 'TRIP_COMMISSION', tripId: trip.id })} isLoading={isStarting}>
                    {t('payments.commission.pay')}
                </Button>
                <div className="text-helper" style={{ fontSize: 13 }}>{t('payments.commission.hint')}</div>
            </>)}
            {error && <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13 }}>{error}</div>}
        </div>
    );
};
