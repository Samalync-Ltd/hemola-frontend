import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { CheckCircle2, XCircle, Clock, AlertTriangle, Loader2 } from 'lucide-react';
import { useT, usePageTitle } from '../../i18n';
import { LanguageSwitch } from '../../components/common/LanguageSwitch';
import { Button } from '../../components/common/Button';
import { paymentService } from '../../services/api';
import { formatAmount, formatMoney } from '../../utils/format';
import authStyles from '../auth/Auth.module.css';
import styles from './PaymentReturn.module.css';

// INTEGRATION.md §19. MyFatoorah sends the user here, paid or not, as
// /payment/return?pid={paymentId} (plus its own paymentId/Id, ignored).
// The result shown always comes from checkPayment — never from the URL.

const POLL_EVERY_MS = 3000;
const POLL_FOR_MS = 60000;
const OPEN = new Set(['CREATED', 'PENDING']);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isNotFound = (err) => /not-found$/.test(err?.code || '');
const isSignedOut = (err) => /unauthenticated$/.test(err?.code || '');

export const PaymentReturn = () => {
    const { t } = useT();
    usePageTitle('payments.pageTitle');
    const navigate = useNavigate();
    const [params] = useSearchParams();
    const pid = (params.get('pid') || '').trim();

    // view: checking | PAID | FAILED | EXPIRED | MISMATCH | stillPending | notFound | checkFailed
    const [view, setView] = useState('checking');
    const [payment, setPayment] = useState(null);
    // The payment's own record: what it paid for (§20.4) and whether it will be refunded.
    const [record, setRecord] = useState(null);
    const [retrying, setRetrying] = useState(false);
    const run = useRef(0);

    const goToLogin = useCallback(() => {
        const back = `/payment/return?pid=${encodeURIComponent(pid)}`;
        navigate(`/login?next=${encodeURIComponent(back)}`, { replace: true });
    }, [navigate, pid]);

    const check = useCallback(async () => {
        const mine = ++run.current;
        const stale = () => mine !== run.current;
        setView('checking');
        if (!pid) { setView('notFound'); return; }

        if (!(await paymentService.isSignedIn())) { if (!stale()) goToLogin(); return; }

        const started = Date.now();
        for (;;) {
            let result;
            try {
                result = await paymentService.checkPayment(pid);
            } catch (err) {
                if (stale()) return;
                if (isSignedOut(err)) { goToLogin(); return; }
                setView(isNotFound(err) ? 'notFound' : 'checkFailed');
                return;
            }
            if (stale()) return;
            setPayment(result);
            if (!OPEN.has(result?.status)) {
                const rec = await paymentService.getPayment(pid).catch(() => null);
                if (stale()) return;
                setRecord(rec);
                setView(['PAID', 'FAILED', 'EXPIRED', 'MISMATCH'].includes(result?.status) ? result.status : 'checkFailed');
                return;
            }
            if (Date.now() - started + POLL_EVERY_MS > POLL_FOR_MS) { setView('stillPending'); return; }
            await sleep(POLL_EVERY_MS);
            if (stale()) return;
        }
    }, [pid, goToLogin]);

    useEffect(() => {
        check();
        return () => { run.current += 1; };
    }, [check]);

    // FAILED: the same MyFatoorah page takes another attempt while it is valid.
    const tryAgain = async () => {
        setRetrying(true);
        try {
            const url = await paymentService.getRetryUrl(pid);
            if (url) { window.location.assign(url); return; }
        } catch { /* fall through to where the payment started */ }
        setRetrying(false);
        navigate(back.to);
    };

    const money = payment
        ? (payment.currency && payment.currency !== 'SAR' ? `${formatAmount(payment.amount)} ${payment.currency}` : formatMoney(payment.amount))
        : '';

    // Where the payment started, to go back to.
    const back = record?.purpose === 'TRIP_COMMISSION' && record.tripId
        ? { to: `/app/trips/${record.tripId}/track`, label: t('payments.toTrip') }
        : record?.purpose === 'DEBT_PAYMENT'
            ? { to: '/app/account', label: t('payments.toAccount') }
            : { to: '/app/wallet', label: t('payments.toWallet') };
    // What a confirmed payment did. A commission paid after the trip ended
    // (or paid twice) is refunded by hand (refundDue, §20.4).
    const outcome = view !== 'PAID' || !record ? null
        : record.purpose === 'TRIP_COMMISSION' ? t(record.refundDue ? 'payments.willRefund' : 'payments.commissionDone')
            : record.purpose === 'DEBT_PAYMENT' ? t('payments.debtDone')
                : null;

    const content = {
        checking: { icon: <Loader2 className={styles.spin} />, tone: 'muted', title: t('payments.checking') },
        PAID: { icon: <CheckCircle2 />, tone: 'success', title: t('payments.paid'), detail: t('payments.amount', { amount: money }) },
        FAILED: { icon: <XCircle />, tone: 'error', title: t('payments.failed') },
        EXPIRED: { icon: <Clock />, tone: 'muted', title: t('payments.expired') },
        MISMATCH: { icon: <AlertTriangle />, tone: 'warning', title: t('payments.mismatch') },
        stillPending: { icon: <Clock />, tone: 'warning', title: t('payments.stillPending') },
        notFound: { icon: <AlertTriangle />, tone: 'muted', title: t('payments.notFound') },
        checkFailed: { icon: <AlertTriangle />, tone: 'warning', title: t('payments.checkFailed') },
    }[view];

    return (
        <div className={authStyles.container}>
            <div className={authStyles.card}>
                <div className={authStyles.langRow}><LanguageSwitch /></div>
                <img src="/logos/2.png" alt={t('brand.name')} className={styles.logo} />

                <div className={`${styles.icon} ${styles[content.tone]}`} aria-hidden="true">{content.icon}</div>
                <h1 className={styles.title} role="status" aria-live="polite">{content.title}</h1>
                {content.detail && <p className={styles.detail}>{content.detail}</p>}
                {outcome && <p className={styles.outcome}>{outcome}</p>}

                {view !== 'checking' && (
                    <div className={styles.actions}>
                        {view === 'FAILED' && (
                            <Button size="lg" style={{ width: '100%' }} isLoading={retrying} onClick={tryAgain}>{t('payments.tryAgain')}</Button>
                        )}
                        {view === 'checkFailed' && (
                            <Button size="lg" style={{ width: '100%' }} onClick={check}>{t('payments.checkAgain')}</Button>
                        )}
                        {view === 'notFound'
                            ? <Link className={styles.link} to="/">{t('payments.toHome')}</Link>
                            : <Link className={styles.link} to={back.to}>{back.label}</Link>}
                    </div>
                )}
            </div>
        </div>
    );
};

export default PaymentReturn;
