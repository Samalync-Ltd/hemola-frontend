// Cash trips (hemooltak-backend INTEGRATION.md §20). A trip with
// paymentMethod 'CASH' is paid in cash at delivery, and its carrier pays the
// platform's commission online first. Any other trip is a wallet trip from
// before, and keeps working as it always has.

export const isCashTrip = (trip) => trip?.paymentMethod === 'CASH';

/** The carrier still has to pay the commission: no stages, no phones, no site details yet. */
export const isCommissionDue = (trip) =>
    isCashTrip(trip) && trip.commissionStatus === 'DUE' && (trip.overallStatus ?? trip.status) === 'ACTIVE';

/** "1:05:09" / "4:09" until `until`; null once it has passed. */
export const formatCountdown = (until, now = Date.now()) => {
    const ms = new Date(until).getTime() - now;
    if (!Number.isFinite(ms) || ms <= 0) return null;
    const total = Math.floor(ms / 1000);
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    const pad = (n) => String(n).padStart(2, '0');
    return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`;
};
