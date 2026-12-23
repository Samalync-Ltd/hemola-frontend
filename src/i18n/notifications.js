import { translate, hasText } from '.';
import { TripStage } from '../constants/enums';

/**
 * A notification in the user's language.
 *
 * The backend stores each notification with its text already written in
 * Arabic (users/{uid}/notifications: type, title, body — INTEGRATION.md
 * §17.2), from fixed templates (functions/src/notificationText.ts). Arabic
 * shows that text exactly. English is rebuilt from the `type`: the values in
 * the Arabic text (an amount, a trip stage, a quick message) are read back
 * out by matching it against the same template, then put into the English
 * one. If the text doesn't match (an older template), a version without the
 * value is shown. What an admin typed — a broadcast, a rejection reason — is
 * shown as written.
 */
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Reads the {placeholders} of an Arabic template back out of a rendered text. */
const readValues = (template, text) => {
    const names = [];
    const pattern = template.split(/(\{\w+\})/).map((part) => {
        const name = part.match(/^\{(\w+)\}$/)?.[1];
        if (!name) return escapeRegExp(part);
        names.push(name);
        return '(.+?)';
    }).join('');
    const match = (text || '').trim().match(new RegExp(`^${pattern}$`, 's'));
    return match ? Object.fromEntries(names.map((name, index) => [name, match[index + 1].trim()])) : null;
};

/** The key whose Arabic is exactly `text`, among `keys` under `prefix`. */
const keyWithArabic = (prefix, keys, text) =>
    keys.find((key) => translate('ar', `${prefix}.${key}`) === (text || '').trim()) ?? null;

const QUICK_MESSAGE_KEYS = [
    'EN_ROUTE_TO_PICKUP', 'ARRIVED_AT_PICKUP', 'LOADING_STARTED', 'LOCATION_UNCLEAR', 'RUNNING_LATE', 'NO_ONE_AT_SITE', 'ARRIVED_AT_DELIVERY',
    'GOODS_READY', 'SITE_OPEN', 'SITE_CONTACT_READY', 'CALL_SITE_CONTACT', 'PLEASE_WAIT', 'LOCATION_IN_DETAILS', 'RECEIVED',
];

/**
 * Which wording of a type this is. Some types have different words for the
 * shipper and the carrier (titleCarrier/bodyCarrier, §20.7); the Arabic
 * title or body tells them apart. Returns '' or 'Carrier'.
 */
export const notificationVariant = (type, title, body) => {
    const base = `notifications.types.${type}`;
    if (!hasText(`${base}.titleCarrier`)) return '';
    const sameAs = (key, text) => translate('ar', key) === (text || '').trim();
    if (sameAs(`${base}.bodyCarrier`, body)) return 'Carrier';
    if (sameAs(`${base}.body`, body)) return '';
    // Same title for both (TRIP_CONFIRMED): only the body decides; else the title.
    return translate('ar', `${base}.titleCarrier`) !== translate('ar', `${base}.title`) && sameAs(`${base}.titleCarrier`, title) ? 'Carrier' : '';
};

const englishBody = (type, body, variant = '') => {
    const base = `notifications.types.${type}`;
    if (variant) return translate('en', `${base}.body${variant}`);
    const plain = hasText(`${base}.bodyPlain`) ? translate('en', `${base}.bodyPlain`) : '';
    if (type === 'TRIP_STAGE_CHANGED') {
        const stage = keyWithArabic('notifications.stage', Object.values(TripStage), body);
        return stage ? translate('en', `notifications.stage.${stage}`) : plain;
    }
    if (type === 'QUICK_MESSAGE') {
        const key = keyWithArabic('trips.quick', QUICK_MESSAGE_KEYS, body);
        return key ? translate('en', `trips.quick.${key}`) : plain;
    }
    // The current wording, then an older one still in some inboxes.
    for (const key of ['body', 'bodyLegacy']) {
        if (!hasText(`${base}.${key}`)) continue;
        const template = translate('ar', `${base}.${key}`);
        if (!template.includes('{')) {
            if (key === 'body' || template === (body || '').trim()) return translate('en', `${base}.${key}`);
            continue;
        }
        const values = readValues(template, body);
        if (values) return translate('en', `${base}.${key}`, values);
    }
    return plain;
};

/** `{ title, message }` to show for one notification (as shaped by notificationService). */
export const localizeNotification = (notification, lang) => {
    const { type, title, message } = notification;
    if (lang === 'ar' || type === 'ADMIN_BROADCAST' || !hasText(`notifications.types.${type}.title`)) {
        return { title, message };
    }
    const variant = notificationVariant(type, title, message);
    return { title: translate('en', `notifications.types.${type}.title${variant}`), message: englishBody(type, message, variant) };
};
