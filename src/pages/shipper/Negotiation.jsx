import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Input } from '../../components/common/Input';
import { PriceBlock } from '../../components/common/PriceBlock';
import { shipmentService, offerService } from '../../services/api';
import { UserRole, OfferStatus } from '../../constants/enums';
import { formatTime, formatDate, formatAmount, formatMoney, formatRating, formatRoute, formatWeight } from '../../utils/format';
import { toUserMessage, errorReason } from '../../utils/errors';
import { useT } from '../../i18n';
import { useNames } from '../../i18n/catalog';
import { Loader } from '../../components/common/Loader';
import { DebtNotice } from '../../components/payments/DebtNotice';
import { personName } from '../../i18n/catalog';

/**
 * One shipper↔carrier negotiation thread — shared by both roles (see
 * NegotiationWrapper) so there's a single source of truth for the offer
 * history instead of two divergent screens. `role` says which side the
 * current viewer is on; everything else (who can counter, who the "you"
 * bubble is) follows from that.
 *
 * The `offerId` route param anchors the thread rather than naming "the"
 * current offer — countering creates a brand-new offer id in the real
 * backend's chain model, so the thread is resolved from whichever historical
 * offer id is in the URL and actions always target the thread's live offer
 * (`offer.id` in state), never the URL param directly.
 *
 * Everything here is live (Firestore listeners): the other side's counter,
 * acceptance or rejection, and the shipment's tripId once assigned — no
 * refresh, no polling.
 *
 * Trips are paid in cash at delivery (INTEGRATION.md §20): accepting or
 * countering needs no balance. Someone who owes the platform is refused
 * (SHIPPER_IN_DEBT / CARRIER_IN_DEBT) and offered to pay it here.
 */
export const Negotiation = ({ role = UserRole.SHIPPER }) => {
    const { shipmentId, offerId } = useParams();
    const navigate = useNavigate();
    const { t } = useT();
    const { cargoName, truckName } = useNames();
    const isShipper = role === UserRole.SHIPPER;
    const [shipment, setShipment] = useState(undefined); // undefined = loading, null = gone
    const [offer, setOffer] = useState(undefined);
    const [counterAmount, setCounterAmount] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState('');
    // The refusal said this user owes the platform: offer to pay it.
    const [debtRefusal, setDebtRefusal] = useState(null);
    const [acceptedTripId, setAcceptedTripId] = useState(null);

    const backPath = role === UserRole.CARRIER
        ? `/app/shipments/${shipmentId}`
        : `/app/shipments/${shipmentId}/offers`;

    useEffect(() => {
        if (!shipmentId || !offerId) return undefined;
        const onError = (err) => setError(toUserMessage(err));
        const unsubscribers = [
            shipmentService.subscribe(shipmentId, setShipment, onError),
            offerService.subscribeThread(shipmentId, offerId, setOffer, onError),
        ];
        return () => unsubscribers.forEach((unsubscribe) => unsubscribe());
    }, [shipmentId, offerId, isShipper]);

    const handleActionError = (err) => {
        const reason = errorReason(err);
        if (reason === 'SHIPPER_IN_DEBT' || reason === 'CARRIER_IN_DEBT') {
            setDebtRefusal({ debt: Number(err.details?.debt) || null });
        }
        setError(toUserMessage(err));
    };

    const handleCounter = async () => {
        const amount = Number(counterAmount);
        if (!amount || !offer) return;
        setError('');
        setIsSubmitting(true);
        try {
            await offerService.counterOffer(shipmentId, offer.id, amount);
            setCounterAmount('');
        } catch (err) {
            handleActionError(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleAccept = async () => {
        const price = offer.offeredPrice;
        setError('');
        // The shipper pays the carrier in cash at delivery; the carrier pays
        // the platform's commission to confirm the trip — say so first.
        const confirmText = isShipper
            ? t('offers.negotiation.confirmAcceptShipper', { amount: formatAmount(price) })
            : t('offers.negotiation.confirmAcceptCarrier', { amount: formatAmount(price) });
        if (!window.confirm(confirmText)) return;
        setIsSubmitting(true);
        try {
            const res = await offerService.acceptOffer(shipmentId, offer.id);
            setAcceptedTripId(res?.tripId || null);
        } catch (err) {
            handleActionError(err);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleReject = async () => {
        // Closes only this thread — other carriers' offers stay open, and a
        // rejected carrier may offer again with a new price.
        const reason = window.prompt(t('offers.negotiation.rejectPrompt'), '');
        if (reason === null) return;
        setError('');
        setIsSubmitting(true);
        try {
            await offerService.rejectOffer(shipmentId, offer.id, reason.trim());
            navigate(backPath);
        } catch (err) {
            setError(toUserMessage(err));
            setIsSubmitting(false);
        }
    };

    if (shipment === undefined || offer === undefined) return <Loader label={t('offers.negotiation.loading')} />;
    if (!shipment || !offer) return <div>{t('offers.negotiation.notFound')}</div>;

    const history = offer.history && offer.history.length > 0
        ? offer.history
        : [{ amount: offer.offeredPrice, senderRole: 'CARRIER', timestamp: offer.submittedAt }];
    const currentPrice = offer.offeredPrice;
    const counterpartName = role === UserRole.CARRIER ? t('offers.negotiation.theShipper') : personName(offer.carrierName);
    // It's this viewer's turn only when the live offer was proposed by the
    // OTHER side and it's still open (INTEGRATION.md §9).
    const canRespond = offer.status === OfferStatus.PENDING && offer.proposedBy !== role;
    const isClosed = offer.status !== OfferStatus.PENDING;
    // acceptOffer creates the trip in the same step; the shipment carries its
    // id from then on, so both sides get the button — including the side
    // that didn't press accept, the moment the listener sees it.
    const tripId = offer.status === OfferStatus.ACCEPTED ? (acceptedTripId || shipment.tripId) : null;
    const isCashShipment = shipment.paymentMethod === 'CASH';

    return (<div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <h2 style={{ margin: 0 }}>{t('offers.negotiation.title', { name: counterpartName })}</h2>
          <span className="text-helper">{formatRoute(shipment.pickupCity, shipment.deliveryCity, 'arrowLeft')}</span>
        </div>
        <Button variant="outline" onClick={() => navigate(backPath)}>{t('offers.negotiation.back')}</Button>
      </div>

      {tripId && (
        <div role="status" style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap',
          padding: '16px 20px', borderRadius: 12, backgroundColor: 'rgba(16,185,129,0.08)', border: '1px solid var(--color-success)',
        }}>
          <div>
            <div style={{ fontWeight: 700, color: 'var(--color-success)' }}>{t('offers.negotiation.agreed', { amount: formatMoney(currentPrice) })}</div>
            <div className="text-helper" style={{ fontSize: 13 }}>
              {isShipper
                ? t(isCashShipment ? 'offers.negotiation.agreedHintShipperCash' : 'offers.negotiation.agreedHintShipper')
                : t(isCashShipment ? 'offers.negotiation.agreedHintCarrierCash' : 'offers.negotiation.agreedHintCarrier')}
            </div>
          </div>
          <Button onClick={() => navigate(`/app/trips/${tripId}/track`)}>{t('trips.view')}</Button>
        </div>
      )}

      <div className="responsive-two-col">
        <Card style={{ display: 'flex', flexDirection: 'column', height: '600px' }}>
          <div style={{ flex: 1, overflowY: 'auto', padding: '0 16px', display: 'flex', flexDirection: 'column', gap: 16 }}>
            {history.map((entry, idx) => {
              const isMe = entry.senderRole === role;
              return (<div key={idx} style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: isMe ? 'flex-end' : 'flex-start'
                }}>
                  <div style={{
                    backgroundColor: isMe ? 'var(--color-primary)' : 'var(--color-background)',
                    color: isMe ? 'white' : 'var(--color-text-primary)',
                    padding: '12px 24px',
                    borderRadius: isMe ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
                    border: isMe ? 'none' : '1px solid var(--color-border)'
                }}>
                    <div style={{ fontSize: 13, opacity: 0.8, marginBottom: 4 }}>
                      {isMe ? t('offers.negotiation.you') : counterpartName}
                    </div>
                    <div style={{ fontSize: 20, fontWeight: 'bold' }} dir="ltr">
                      {formatMoney(entry.amount)}
                    </div>
                  </div>
                  <span style={{ fontSize: 11, color: 'var(--color-text-muted)', marginTop: 4 }}>
                    {formatDate(entry.timestamp)} - {formatTime(entry.timestamp)}
                  </span>
                </div>);
            })}
            {offer.status === OfferStatus.ACCEPTED && (
              <div style={{ textAlign: 'center', color: 'var(--color-success)', fontWeight: 'bold', padding: 8 }}>
                {t('offers.negotiation.acceptedNote')}
              </div>
            )}
            {offer.status === OfferStatus.REJECTED && (
              <div style={{ textAlign: 'center', color: 'var(--color-error)', fontWeight: 'bold', padding: 8 }}>
                {t('offers.negotiation.closedNote')}{offer.rejectReason ? ` — ${offer.rejectReason}` : ''}
              </div>
            )}
          </div>

          {!isClosed && (
            <div style={{ marginTop: 24, paddingTop: 24, borderTop: '1px solid var(--color-border)', display: 'flex', gap: 12, alignItems: 'flex-end' }}>
              <div style={{ flex: 1 }}>
                <Input numeric="integer" placeholder={t('offers.negotiation.counterPlaceholder')} value={counterAmount} onChange={e => setCounterAmount(e.target.value)} style={{ marginBottom: 0 }} disabled={!canRespond}/>
              </div>
              <Button variant="secondary" onClick={handleCounter} isLoading={isSubmitting} disabled={!canRespond || !counterAmount}>{t('offers.negotiation.sendOffer')}</Button>
            </div>
          )}
          {!isClosed && !canRespond && (
            <p className="text-helper" style={{ marginTop: 8, fontSize: 12 }}>{t('offers.negotiation.waitingFor', { name: counterpartName })}</p>
          )}
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <Card>
            <h3 style={{ marginBottom: 16 }}>{role === UserRole.CARRIER ? t('shipments.detailsButton') : t('offers.negotiation.carrierDetails')}</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {role === UserRole.CARRIER ? (<>
                <div><strong>{t('shipments.labels.route')}</strong> {formatRoute(shipment.pickupCity, shipment.deliveryCity, 'arrowLeft')}</div>
                <div><strong>{t('shipments.labels.cargo')}</strong> {cargoName(shipment)} ({formatWeight(shipment.weight)})</div>
              </>) : (<>
                <div><strong>{t('offers.negotiation.labels.name')}</strong> {personName(offer.carrierName)}</div>
                <div><strong>{t('offers.negotiation.labels.rating')}</strong> ⭐ {formatRating(offer.carrierRating, offer.carrierCompletedTrips)}</div>
                <div><strong>{t('offers.negotiation.labels.completedTrips')}</strong> {offer.carrierCompletedTrips ?? 0}</div>
                <div><strong>{t('shipments.labels.truck')}</strong> {truckName(offer.carrierTruckType)}</div>
              </>)}
            </div>
          </Card>

          {debtRefusal && <DebtNotice role={role} initialAmount={debtRefusal.debt} />}

          {error && (
            <div role="alert" style={{ padding: 12, borderRadius: 8, backgroundColor: 'rgba(229,62,62,0.08)', color: 'var(--color-error)', fontSize: 13 }}>
              {error}
            </div>
          )}

          {!isClosed && (
            <Card>
              <h3 style={{ marginBottom: 16 }}>{t('offers.negotiation.decide')}</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <PriceBlock label={t('offers.negotiation.currentPrice')} amount={currentPrice} size="lg"/>
                {isShipper && (
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{t('payments.cash.beforeAccept', { amount: formatAmount(currentPrice) })}</div>
                )}
                <Button style={{ marginTop: 16 }} onClick={handleAccept} isLoading={isSubmitting} disabled={!canRespond}>
                  {isShipper ? t('offers.negotiation.acceptShipper') : t('offers.negotiation.acceptCarrier')}
                </Button>
                <Button variant="danger" onClick={handleReject} isLoading={isSubmitting} disabled={!canRespond}>{t('offers.negotiation.reject')}</Button>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>);
};
