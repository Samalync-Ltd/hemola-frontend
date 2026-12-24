import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { UserX, Loader2 } from 'lucide-react';
import { useT, usePageTitle } from '../../i18n';
import { LanguageSwitch } from '../../components/common/LanguageSwitch';
import { Button } from '../../components/common/Button';
import { DeleteAccountModal } from '../../components/profile/DeleteAccountModal';
import { authService } from '../../services/api';
import authStyles from '../auth/Auth.module.css';
import styles from './PaymentReturn.module.css';

/**
 * https://hemooltak-sa.com/account/delete — the deletion page linked from the
 * Google Play listing. Signed-out visitors sign in and come back here; then
 * it is the same flow as on the account page (INTEGRATION.md §21).
 */
export const DeleteAccount = () => {
    const { t } = useT();
    usePageTitle('account.deletion.pageTitle');
    const navigate = useNavigate();
    const [user, setUser] = useState(null);
    const [isOpen, setIsOpen] = useState(false);

    useEffect(() => {
        let alive = true;
        authService.getCurrentUser().then((u) => {
            if (!alive) return;
            if (!u || u.role === 'ADMIN') navigate(`/login?next=${encodeURIComponent('/account/delete')}`, { replace: true });
            else setUser(u);
        }).catch(() => navigate(`/login?next=${encodeURIComponent('/account/delete')}`, { replace: true }));
        return () => { alive = false; };
    }, [navigate]);

    return (
        <div className={authStyles.container}>
            <div className={authStyles.card}>
                <div className={authStyles.langRow}><LanguageSwitch /></div>
                <img src="/logos/2.png" alt={t('brand.name')} className={styles.logo} />
                {!user ? (
                    <div className={`${styles.icon} ${styles.muted}`} aria-hidden="true"><Loader2 className={styles.spin} /></div>
                ) : (
                    <>
                        <div className={`${styles.icon} ${styles.error}`} aria-hidden="true"><UserX /></div>
                        <h1 className={styles.title}>{t('account.deletion.pageTitle')}</h1>
                        <p className={styles.detail}>{t('account.deletion.pageIntro')}</p>
                        <p className={styles.detail} dir="auto" style={{ fontWeight: 600 }}>{user.companyName || user.name}{user.email ? ` — ${user.email}` : ''}</p>
                        <div className={styles.actions}>
                            <Button size="lg" variant="danger" style={{ width: '100%' }} onClick={() => setIsOpen(true)}>{t('account.deletion.button')}</Button>
                            <Link className={styles.link} to="/app/account">{t('account.deletion.backToAccount')}</Link>
                        </div>
                        <DeleteAccountModal isOpen={isOpen} onClose={() => setIsOpen(false)} user={user} />
                    </>
                )}
            </div>
        </div>
    );
};

export default DeleteAccount;
