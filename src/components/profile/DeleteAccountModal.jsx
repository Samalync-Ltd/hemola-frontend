import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Card } from '../common/Card';
import { Button } from '../common/Button';
import { Input } from '../common/Input';
import { authService } from '../../services/api';
import { toUserMessage, errorReason } from '../../utils/errors';
import { useT } from '../../i18n';

const BLOCKERS = ['ACTIVE_TRIP', 'ASSIGNED_SHIPMENT', 'DEBT', 'WALLET_BALANCE', 'OPEN_PAYMENT', 'PENDING_WITHDRAWAL', 'REFUND_DUE'];

/**
 * Account deletion (INTEGRATION.md §21): confirm, enter the password (a fresh
 * sign-in), then deleteMyAccount straight away.
 *
 * step: confirm | password | blocked | failed
 */
export const DeleteAccountModal = ({ isOpen, onClose, user }) => {
    const [step, setStep] = useState('confirm');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [blockers, setBlockers] = useState([]);
    const [isWorking, setIsWorking] = useState(false);
    const navigate = useNavigate();
    const { t } = useT();

    useEffect(() => {
        if (isOpen) {
            setStep('confirm'); setPassword(''); setError(''); setBlockers([]);
        }
    }, [isOpen]);

    if (!isOpen) return null;

    const finish = async () => {
        await authService.clearAfterDeletion();
        navigate('/login?deleted=1', { replace: true });
    };

    // Calls deleteMyAccount and routes every answer to its screen.
    const runDelete = async () => {
        setIsWorking(true);
        setError('');
        try {
            await authService.deleteMyAccount();
            await finish();
        } catch (err) {
            const reason = errorReason(err);
            if (reason === 'ACCOUNT_DELETE_BLOCKED') {
                const list = err?.details?.blockers;
                setBlockers(Array.isArray(list) ? list : []);
                setError(toUserMessage(err));
                setStep('blocked');
            } else if (reason === 'REAUTH_REQUIRED') {
                setError(toUserMessage(err));
                setPassword('');
                setStep('password');
            } else if (/unauthenticated$/.test(err?.code || '')) {
                setError(t('errors.app.sessionExpiredRetry'));
                setStep('failed');
            } else {
                // Network, timeout, internal: the backend carries on from where it stopped (§21.6).
                console.error('deleteMyAccount failed', err);
                setError(t('account.deletion.failed'));
                setStep('failed');
            }
        } finally {
            setIsWorking(false);
        }
    };

    const handlePassword = async (e) => {
        e.preventDefault();
        if (!password) { setError(t('account.deletion.passwordRequired')); return; }
        setIsWorking(true);
        setError('');
        try {
            await authService.reauthenticate(password, user?.phone);
        } catch (err) {
            setError(toUserMessage(err, t('errors.app.currentPasswordCheckFailed')));
            setIsWorking(false);
            return;
        }
        await runDelete();
    };

    const danger = { backgroundColor: 'var(--color-error)', color: 'white', flex: 1 };

    return createPortal(
        <div role="dialog" aria-modal="true" aria-labelledby="delete-account-title" style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
            <div style={{ width: 440, maxWidth: '90%' }}>
                <Card>
                    <h3 id="delete-account-title" style={{ marginBottom: 12, color: 'var(--color-error)' }}>{t('account.deletion.title')}</h3>

                    {step === 'confirm' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <p style={{ margin: 0, lineHeight: 1.7 }}>{t('account.deletion.text')}</p>
                            <div style={{ display: 'flex', gap: 12 }}>
                                <Button type="button" style={danger} onClick={() => setStep('password')}>{t('account.deletion.confirm')}</Button>
                                <Button type="button" variant="outline" style={{ flex: 1 }} onClick={onClose}>{t('account.deletion.cancel')}</Button>
                            </div>
                        </div>
                    )}

                    {step === 'password' && (
                        <form onSubmit={handlePassword} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <Input type="password" label={t('account.deletion.password')} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
                            {error && <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13 }}>{error}</div>}
                            <div style={{ display: 'flex', gap: 12 }}>
                                <Button type="submit" style={danger} isLoading={isWorking}>{isWorking ? t('account.deletion.deleting') : t('account.deletion.confirm')}</Button>
                                <Button type="button" variant="outline" style={{ flex: 1 }} onClick={onClose} disabled={isWorking}>{t('account.deletion.cancel')}</Button>
                            </div>
                        </form>
                    )}

                    {step === 'blocked' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                            <div role="alert" style={{ fontWeight: 600 }}>{error}</div>
                            {blockers.length > 0 && (
                                <ul style={{ margin: 0, paddingInlineStart: 20, display: 'flex', flexDirection: 'column', gap: 6 }}>
                                    {blockers.map((code) => (
                                        <li key={code}>{BLOCKERS.includes(code) ? t(`account.deletion.blockers.${code}`) : code}</li>
                                    ))}
                                </ul>
                            )}
                            <Button type="button" variant="outline" onClick={onClose}>{t('trips.cancelModal.ok')}</Button>
                        </div>
                    )}

                    {step === 'failed' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                            <div role="alert" style={{ color: 'var(--color-error)' }}>{error}</div>
                            <div style={{ display: 'flex', gap: 12 }}>
                                <Button type="button" style={danger} isLoading={isWorking} onClick={runDelete}>{t('account.deletion.retry')}</Button>
                                <Button type="button" variant="outline" style={{ flex: 1 }} onClick={onClose} disabled={isWorking}>{t('account.deletion.cancel')}</Button>
                            </div>
                        </div>
                    )}
                </Card>
            </div>
        </div>,
        document.body
    );
};
