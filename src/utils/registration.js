import { DOCUMENT_KEYS } from '../constants/documentKeys';

/** The account documents sign-up requires, per role and account type (same rule as Register.jsx). */
export const requiredDocumentTypes = (role, accountType) => {
    if (accountType === 'COMPANY') return [DOCUMENT_KEYS.COMMERCIAL_REGISTRATION, DOCUMENT_KEYS.MANAGER_ID];
    if (role === 'CARRIER') return [DOCUMENT_KEYS.NATIONAL_ID, DOCUMENT_KEYS.PUBLIC_DRIVING_LICENCE];
    return [DOCUMENT_KEYS.NATIONAL_ID];
};

/**
 * What an account's sign-up never saved: required documents with no record,
 * and, for a carrier, a truck. Empty when the sign-up is complete.
 * `profile` is the full profile (documents and trucks loaded).
 */
export const missingRegistrationParts = (profile) => {
    if (!profile || (profile.role !== 'SHIPPER' && profile.role !== 'CARRIER')) return { documents: [], truck: false };
    const have = new Set((profile.documents || []).filter((d) => d.fileUrl).map((d) => d.type));
    const documents = requiredDocumentTypes(profile.role, profile.accountType).filter((type) => !have.has(type));
    const truck = profile.role === 'CARRIER' && (profile.trucks || []).length === 0;
    return { documents, truck };
};

export const isRegistrationIncomplete = (profile) => {
    const missing = missingRegistrationParts(profile);
    return missing.documents.length > 0 || missing.truck;
};
