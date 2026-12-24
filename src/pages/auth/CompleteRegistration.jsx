import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './Auth.module.css';
import { Input } from '../../components/common/Input';
import { FileInput } from '../../components/common/FileInput';
import { Button } from '../../components/common/Button';
import { Loader } from '../../components/common/Loader';
import { LanguageSwitch } from '../../components/common/LanguageSwitch';
import { authService } from '../../services/api';
import { toUserMessage } from '../../utils/errors';
import { missingRegistrationParts } from '../../utils/registration';
import { DOCUMENT_KEYS } from '../../constants/documentKeys';
import { TRUCK_TYPE_OPTIONS } from '../../constants/enums';
import { useT, usePageTitle } from '../../i18n';
import { truckTypeName } from '../../i18n/catalog';

const DOCUMENT_LABELS = {
    [DOCUMENT_KEYS.NATIONAL_ID]: 'auth.register.nationalId',
    [DOCUMENT_KEYS.PUBLIC_DRIVING_LICENCE]: 'auth.register.drivingLicence',
    [DOCUMENT_KEYS.COMMERCIAL_REGISTRATION]: 'auth.register.commercialRegistration',
    [DOCUMENT_KEYS.MANAGER_ID]: 'auth.register.managerId',
};

/**
 * /register/complete — the account exists (signUp succeeded) but the sign-up
 * was cut off before its documents or truck were saved. The user signs in
 * and lands here, sends only what is missing, and the account goes to review
 * as usual. Nothing else in the app is reachable until then.
 */
export const CompleteRegistration = () => {
    const navigate = useNavigate();
    const { t, lang } = useT();
    usePageTitle('auth.complete.pageTitle');
    const [missing, setMissing] = useState(null);
    const [files, setFiles] = useState({});
    const [truck, setTruck] = useState({ brand: '', model: '', truckType: '', customType: '', capacityTons: '', plateNumber: '' });
    const [errors, setErrors] = useState({});
    const [isLoading, setIsLoading] = useState(false);
    const [progress, setProgress] = useState(null);
    const [isDone, setIsDone] = useState(false);

    useEffect(() => {
        authService.getCurrentUser().then((user) => {
            if (!user) { navigate(`/login?next=${encodeURIComponent('/register/complete')}`, { replace: true }); return; }
            const parts = missingRegistrationParts(user);
            if (parts.documents.length === 0 && !parts.truck) { navigate('/login', { replace: true }); return; }
            setMissing(parts);
        }).catch(() => navigate('/login', { replace: true }));
    }, [navigate]);

    useEffect(() => {
        if (!isLoading) return undefined;
        const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [isLoading]);

    if (!missing) return <Loader variant="screen" label={t('auth.complete.loading')} />;

    const onFile = (name, file) => { setFiles((f) => ({ ...f, [name]: file })); setErrors((e) => ({ ...e, [name]: null })); };
    const onText = (e) => setTruck((v) => ({ ...v, [e.target.name]: e.target.value }));

    const validate = () => {
        const next = {};
        missing.documents.forEach((type) => { if (!files[type]) next[type] = t('common.required'); });
        if (missing.truck) {
            if (!truck.brand.trim()) next.brand = t('common.required');
            if (!truck.model.trim()) next.model = t('common.required');
            if (!truck.truckType) next.truckType = t('auth.register.chooseTruckType');
            if (truck.truckType === 'OTHER' && !truck.customType.trim()) next.customType = t('auth.register.specifyTruckType');
            if (!truck.capacityTons || Number(truck.capacityTons) <= 0) next.capacityTons = t('auth.register.validCapacity');
            if (!truck.plateNumber.trim()) next.plateNumber = t('common.required');
            if (!files.operatingCard) next.operatingCard = t('common.required');
            if (!files.registration) next.registration = t('common.required');
        }
        setErrors(next);
        return Object.keys(next).length === 0;
    };

    const onSubmit = async (e) => {
        e.preventDefault();
        if (!validate()) return;
        setIsLoading(true);
        setProgress(null);
        try {
            await authService.completeRegistration({
                files: Object.fromEntries(missing.documents.map((type) => [type, files[type]])),
                trucks: missing.truck ? [{
                    brand: truck.brand, model: truck.model, type: truck.truckType,
                    ...(truck.truckType === 'OTHER' ? { customType: truck.customType } : {}),
                    capacityTons: truck.capacityTons, plateNumber: truck.plateNumber,
                    operatingCardFile: files.operatingCard, registrationFile: files.registration,
                }] : [],
            }, setProgress);
            setIsDone(true);
        } catch (err) {
            setErrors({ form: toUserMessage(err, t('auth.register.uploadsFailed')) });
        } finally {
            setIsLoading(false);
        }
    };

    const backToLogin = async () => { await authService.logout(); navigate('/login'); };

    return (
        <div className={styles.container}>
            <div className={styles.card}>
                <div className={styles.langRow}><LanguageSwitch /></div>
                <div className={styles.logoArea} style={{ marginBottom: 24 }}>
                    <img src="/logos/2.png" alt={t('brand.name')} style={{ height: 80, objectFit: 'contain' }} />
                </div>

                {isDone ? (
                    <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: 32, marginBottom: 16 }}>⏳</div>
                        <h2 style={{ marginBottom: 16 }}>{t('layout.underReviewTitle')}</h2>
                        <p style={{ color: 'var(--color-text-muted)', marginBottom: 32 }}>{t('layout.underReviewText')}</p>
                        <Button type="button" variant="outline" style={{ width: '100%' }} onClick={backToLogin}>{t('auth.backToSignIn')}</Button>
                    </div>
                ) : (
                    <form onSubmit={onSubmit} noValidate>
                        <h2 style={{ textAlign: 'center', marginBottom: 8 }}>{t('auth.complete.title')}</h2>
                        <p style={{ color: 'var(--color-text-muted)', textAlign: 'center', marginBottom: 24 }}>{t('auth.complete.intro')}</p>

                        {missing.documents.length > 0 && (<>
                            <h3 style={{ marginBottom: 12 }}>{t('auth.complete.documents')}</h3>
                            {missing.documents.map((type) => (
                                <FileInput key={type} name={type} label={t(DOCUMENT_LABELS[type])} file={files[type]} onChange={onFile} error={errors[type]} />
                            ))}
                        </>)}

                        {missing.truck && (<>
                            <h3 style={{ margin: '16px 0 12px' }}>{t('auth.complete.truck')}</h3>
                            <Input name="brand" label={t('account.truck.brand')} value={truck.brand} onChange={onText} error={errors.brand} />
                            <Input name="model" label={t('account.truck.model')} value={truck.model} onChange={onText} error={errors.model} />
                            <div style={{ marginBottom: 16 }}>
                                <label htmlFor="complete-truck-type" style={{ display: 'block', marginBottom: 8, fontSize: 14 }}>{t('account.truck.type')}</label>
                                <select id="complete-truck-type" name="truckType" value={truck.truckType} onChange={onText}
                                    style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid var(--color-border)' }}>
                                    <option value="" disabled>{t('account.truck.chooseType')}</option>
                                    {TRUCK_TYPE_OPTIONS.map((code) => <option key={code} value={code}>{truckTypeName(code, null, lang)}</option>)}
                                </select>
                                {errors.truckType && <span style={{ color: 'var(--color-error)', fontSize: 13 }}>{errors.truckType}</span>}
                            </div>
                            {truck.truckType === 'OTHER' && (
                                <Input name="customType" label={t('account.truck.customType')} value={truck.customType} onChange={onText} error={errors.customType} />
                            )}
                            <Input name="capacityTons" numeric="decimal" label={t('account.truck.capacity')} value={truck.capacityTons} onChange={onText} error={errors.capacityTons} />
                            <Input name="plateNumber" label={t('account.truck.plate')} value={truck.plateNumber} onChange={onText} error={errors.plateNumber} />
                            <FileInput name="operatingCard" label={t('account.truck.operatingCard')} file={files.operatingCard} onChange={onFile} error={errors.operatingCard} />
                            <FileInput name="registration" label={t('account.truck.registration')} file={files.registration} onChange={onFile} error={errors.registration} />
                        </>)}

                        {isLoading && (
                            <div role="status" aria-live="polite" style={{ marginTop: 16, textAlign: 'center', color: 'var(--color-text-muted)', fontSize: 14 }}>
                                {progress && progress.total > 0 ? t('auth.register.uploading', { done: progress.done, total: progress.total }) : t('common.loading')}
                                <div style={{ fontSize: 12, marginTop: 4 }}>{t('auth.register.dontClose')}</div>
                            </div>
                        )}
                        {errors.form && (
                            <div role="alert" style={{ marginTop: 16, padding: '12px 16px', borderRadius: 8, color: 'var(--color-error)', backgroundColor: 'rgba(239, 68, 68, 0.08)', border: '1px solid var(--color-error)' }}>
                                {errors.form}
                            </div>
                        )}

                        <div style={{ display: 'flex', gap: 16, marginTop: 24 }}>
                            <Button type="button" variant="outline" style={{ flex: 1 }} onClick={backToLogin} disabled={isLoading}>{t('auth.backToSignIn')}</Button>
                            <Button type="submit" style={{ flex: 2 }} isLoading={isLoading}>{t('auth.complete.submit')}</Button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};

export default CompleteRegistration;
