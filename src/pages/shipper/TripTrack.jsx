import React, { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Building2, Clock, Hourglass } from 'lucide-react';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { tripService, shipmentService } from '../../services/api';
import { TripStage as TripStageEnum, UserRole } from '../../constants/enums';
import { ProofPhotoView } from '../../components/trip/ProofPhotoCapture';
import { QuickMessagePanel } from '../../components/trip/QuickMessagePanel';
import { CancelTripModal } from '../../components/trip/CancelTripModal';
import { openInMaps } from '../../components/map/TripMap';
import { MapThumbnail } from '../../components/map/MapThumbnail';
import { CallButton } from '../../components/trip/CallButton';
import { toUserMessage } from '../../utils/errors';
import { formatAmount, formatClock, formatDateTime, formatMoney, formatRoute, formatWeight, minutesAgo } from '../../utils/format';
import { useT } from '../../i18n';
import { useNames } from '../../i18n/catalog';
import { Loader } from '../../components/common/Loader';
import { useUnreadTripMessages } from '../../hooks/useUnreadTripMessages';
import { isCashTrip, isCommissionDue } from '../../utils/cash';
import { personName } from '../../i18n/catalog';

const stageOrder = [
    TripStageEnum.ASSIGNED,
    TripStageEnum.EN_ROUTE_PICKUP,
    TripStageEnum.ARRIVED_PICKUP,
    TripStageEnum.LOADED,
    TripStageEnum.EN_ROUTE_DELIVERY,
    TripStageEnum.DELIVERED
];

const AwaitingProof = () => {
    const { t } = useT();
    return (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div className="text-helper" style={{ fontSize: 12 }}>{t('trips.awaitingCarrierUpload')}</div>
            <Clock size={20} color="var(--color-text-muted)" />
        </div>
    );
};

export const TripTrack = () => {
    const { tripId } = useParams();
    const navigate = useNavigate();
    const { t } = useT();
    const { cargoName } = useNames();
    const { hash } = useLocation();
    const messagesRef = useRef(null);
    const [trip, setTrip] = useState(undefined); // undefined = loading, null = not found
    const [shipment, setShipment] = useState(null);
    const [error, setError] = useState('');
    const [messageError, setMessageError] = useState('');
    const [isCancelOpen, setIsCancelOpen] = useState(false);
    const [isSendingMessage, setIsSendingMessage] = useState(false);

    // Live: the carrier's stage updates, proof photos and messages appear
    // without a refresh.
    useEffect(() => {
        if (!tripId) return undefined;
        return tripService.subscribe(tripId, setTrip, (err) => { setError(toUserMessage(err)); setTrip(null); });
    }, [tripId]);

    const shipmentId = trip?.shipmentId;
    useEffect(() => {
        if (!shipmentId) return;
        shipmentService.getShipmentById(shipmentId).then(setShipment).catch(() => setShipment(null));
    }, [shipmentId]);

    const { newMessageIds, unreadCount } = useUnreadTripMessages(trip, trip?.shipperId, messagesRef);

    // Live truck position (INTEGRATION.md §9) — listened to only while the
    // carrier's app is sending it, so a finished trip costs no reads.
    const [truckLocation, setTruckLocation] = useState(null);
    const isTracking = trip?.overallStatus === 'ACTIVE' && tripService.trackedStages.includes(trip?.currentStage);
    useEffect(() => {
        if (!tripId || !isTracking) { setTruckLocation(null); return undefined; }
        return tripService.subscribeLiveLocation(tripId, setTruckLocation, () => setTruckLocation(null));
    }, [tripId, isTracking]);
    // Re-render every 30 s so «آخر تحديث منذ …» stays current between updates.
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        if (!isTracking) return undefined;
        const timer = setInterval(() => setNow(Date.now()), 30000);
        return () => clearInterval(timer);
    }, [isTracking]);

    const hasTrip = !!trip;
    useEffect(() => {
        if (hasTrip && hash === '#messages') {
            setTimeout(() => messagesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
        }
    }, [hasTrip, hash]);

    if (trip === undefined)
        return <Loader label={t('trips.loadingOne')} />;
    if (!trip)
        return <div>{error || t('errors.app.tripNotFound')}</div>;

    const isCancelled = trip.overallStatus === 'CANCELLED';
    const currentStageIndex = stageOrder.indexOf(trip.currentStage);
    const isDelivered = trip.currentStage === TripStageEnum.DELIVERED;
    const isCash = isCashTrip(trip);
    // A cash trip waits for the carrier to pay the commission (§20.1): no
    // phone and no site details until then.
    const commissionDue = isCommissionDue(trip);
    // Cancelling is only possible before the cargo is loaded — from «تم
    // التحميل» on, only support can end the trip.
    const canCancel = !isCancelled && !isDelivered && tripService.cancellableStages.includes(trip.currentStage);
    const cargoType = cargoName(shipment || trip);
    const loadingDate = shipment?.loadingDate || trip.loadingDate;

    const handleSendMessage = async (key) => {
        setMessageError('');
        setIsSendingMessage(true);
        try {
            await tripService.sendQuickMessage(trip.id, UserRole.SHIPPER, key);
        } catch (err) {
            setMessageError(toUserMessage(err));
        } finally {
            setIsSendingMessage(false);
        }
    };

    const truckAgeMin = truckLocation?.updatedAt ? Math.max(0, Math.floor((now - new Date(truckLocation.updatedAt).getTime()) / 60000)) : null;
    // A position older than a few minutes means no signal, or the truck is standing still.
    const isTruckStale = truckAgeMin != null && truckAgeMin >= 5;
    const truckAgeText = truckAgeMin == null ? '' : minutesAgo(truckAgeMin);

    const stagesList = stageOrder.map((stage) => ({
        stage,
        timestamp: (trip.stages || []).find((s) => s.stage === stage)?.timestamp ?? null,
    }));

    return (<div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 600, margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
        <h2 style={{ margin: 0 }}>{formatRoute(trip.pickupCity, trip.deliveryCity, 'arrowLeft')}</h2>
        <Button variant="outline" size="sm" onClick={() => navigate('/app/trips')}>{t('offers.negotiation.back')}</Button>
      </div>

      <Card style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div className="text-helper" style={{ fontSize: 12 }}>{t('shipments.cargoType')}</div>
          <div style={{ fontWeight: 'bold', fontSize: 16 }}>{cargoType || '—'}</div>
          {(shipment?.weight ?? trip.weight) != null && (
            <div className="text-helper" style={{ fontSize: 12 }}>{formatWeight(shipment?.weight ?? trip.weight)}</div>
          )}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
          <div className="text-helper" style={{ fontSize: 12 }}>{t('shipments.loadingDate')}</div>
          <div style={{ fontWeight: 'bold', fontSize: 14 }}>
            {formatDateTime(loadingDate)}
          </div>
        </div>
      </Card>

      <Card style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 40, height: 40, backgroundColor: 'var(--color-background)', borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Building2 size={20} />
          </div>
          <div>
            <div className="text-helper" style={{ fontSize: 12 }}>{t('trips.assignedCarrier')}</div>
            <div style={{ fontWeight: 'bold', fontSize: 16 }}>{personName(trip.carrierName) || t('trips.carrierUnavailable')}</div>
          </div>
        </div>
      </Card>

      {commissionDue && (
        <div role="status" style={{ display: 'flex', gap: 12, alignItems: 'flex-start', padding: 16, borderRadius: 12, backgroundColor: 'rgba(255,122,41,0.08)', border: '1px solid rgba(255,122,41,0.45)' }}>
          <Hourglass size={22} color="var(--color-accent)" style={{ flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
          <div>
            <div style={{ fontWeight: 800, fontSize: 17 }}>{t('payments.cash.awaitingCarrier')}</div>
            {trip.commissionDueBy && (
              <div className="text-helper" style={{ fontSize: 13, marginTop: 4 }}>{t('payments.cash.awaitingCarrierHint', { time: formatDateTime(trip.commissionDueBy) })}</div>
            )}
          </div>
        </div>
      )}

      {!isCancelled && !isDelivered && !commissionDue && <CallButton phoneNumber={trip.carrierPhone} label={t('trips.callCarrier')} />}

      <div style={{ backgroundColor: 'rgba(255,122,41,0.1)', padding: '20px 24px', borderRadius: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 24, fontWeight: 'bold', color: 'var(--color-accent)' }} dir="ltr">{formatMoney(trip.finalPrice)}</div>
        <div style={{ fontWeight: 'bold', fontSize: 16 }}>{t('shipments.finalPrice')}</div>
      </div>

      <h3 style={{ margin: '8px 0 0' }}>{t('trips.status')}</h3>
      <p className="text-helper" style={{ margin: '-16px 0 0', fontSize: 12 }}>{t('trips.statusHintShipper')}</p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 0, paddingInlineStart: 16 }}>
        {stagesList.map((stage, idx) => {
          const stageIdx = stageOrder.indexOf(stage.stage);
          const isCompleted = stageIdx <= currentStageIndex;
          const isCurrent = stageIdx === currentStageIndex;
          return (<div key={stage.stage} style={{ display: 'flex', gap: 16, opacity: isCompleted ? 1 : 0.4 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
              <div style={{
                width: 20, height: 20, borderRadius: '50%',
                backgroundColor: isCurrent ? 'var(--color-surface)' : isCompleted ? 'var(--color-border)' : 'var(--color-surface)',
                border: isCurrent ? '4px solid var(--color-accent)' : '2px solid var(--color-border)',
                marginTop: 2
              }}></div>
              {idx < stagesList.length - 1 && (<div style={{ width: 2, height: 40, backgroundColor: 'var(--color-border)', margin: '4px 0' }}></div>)}
            </div>
            <div style={{ paddingBottom: idx < stagesList.length - 1 ? 24 : 0 }}>
              <div style={{ fontWeight: 'bold', fontSize: 16 }}>{t(`enums.tripStage.${stage.stage}`)}</div>
              {stage.timestamp && <div className="text-helper" style={{ fontSize: 12 }}>{formatDateTime(stage.timestamp)}</div>}
            </div>
          </div>);
        })}
      </div>

      {!commissionDue && (truckLocation || (shipment && (shipment.pickupLat || shipment.deliveryLat))) && (
        <>
          <h3 style={{ marginTop: 8, marginBottom: 8 }}>{t('trips.locationTitle')}</h3>
          {isTracking && (
            <div role="status" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 10, fontSize: 13, backgroundColor: truckLocation && !isTruckStale ? 'rgba(255,122,41,0.1)' : 'var(--color-background)', border: '1px solid var(--color-border)' }}>
              <span aria-hidden="true">🚚</span>
              {!truckLocation ? (
                <span>{t('trips.live.waiting')}</span>
              ) : (
                <span>
                  <strong>{t('trips.live.title')}</strong> · {t('trips.live.lastUpdate', { ago: truckAgeText })}
                  {truckLocation.updatedAt && <span className="text-helper"> ({formatClock(truckLocation.updatedAt, { seconds: false })})</span>}
                  {isTruckStale && <span style={{ display: 'block', color: 'var(--color-text-muted)', fontSize: 12 }}>{t('trips.live.stale')}</span>}
                </span>
              )}
            </div>
          )}
          <MapThumbnail
            pickup={shipment?.pickupLat ? [shipment.pickupLat, shipment.pickupLng] : null}
            delivery={shipment?.deliveryLat ? [shipment.deliveryLat, shipment.deliveryLng] : null}
            carrier={truckLocation ? [truckLocation.lat, truckLocation.lng] : null}
            title={t('trips.mapTitle')}
          />
          {shipment && (shipment.pickupLat || shipment.deliveryLat) && (
          <Card>
            <div className="responsive-two-col-even">
              {shipment.pickupLat && (
                <div>
                  <div className="text-helper">📦 {t('trips.pickupSite')}</div>
                  <Button variant="outline" size="sm" style={{ marginTop: 8 }} onClick={() => openInMaps(shipment.pickupLat, shipment.pickupLng)}>
                    {t('trips.openInGoogleMaps')}
                  </Button>
                </div>
              )}
              {shipment.deliveryLat && (
                <div>
                  <div className="text-helper">🏁 {t('trips.deliverySite')}</div>
                  <Button variant="outline" size="sm" style={{ marginTop: 8 }} onClick={() => openInMaps(shipment.deliveryLat, shipment.deliveryLng)}>
                    {t('trips.openInGoogleMaps')}
                  </Button>
                </div>
              )}
            </div>
          </Card>
          )}
        </>
      )}

      <h3 style={{ marginTop: 16, marginBottom: 8 }}>{t('trips.proofTitle')}</h3>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginBottom: 8 }}>
        <Card>
          <div style={{ fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>{t('trips.proofOfLoad')}</div>
          {trip.proofOfLoad ? <ProofPhotoView label={t('trips.proofOfLoad')} photo={trip.proofOfLoad} /> : <AwaitingProof />}
        </Card>
        <Card>
          <div style={{ fontWeight: 'bold', fontSize: 16, marginBottom: 8 }}>{t('trips.proofOfDelivery')}</div>
          {trip.proofOfDelivery ? <ProofPhotoView label={t('trips.proofOfDelivery')} photo={trip.proofOfDelivery} /> : <AwaitingProof />}
        </Card>
      </div>

      <div ref={messagesRef} id="messages" style={{ scrollMarginTop: 80 }}>
        <h3 style={{ marginTop: 8, marginBottom: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
          {t('trips.messages.title')}
          {unreadCount > 0 && <span style={{ fontSize: 12, padding: '2px 8px', borderRadius: 999, backgroundColor: 'var(--color-accent)', color: 'white' }}>{t('trips.messages.newCount', { count: unreadCount })}</span>}
        </h3>
        {messageError && <div role="alert" style={{ color: 'var(--color-error)', fontSize: 13, marginBottom: 8 }}>{messageError}</div>}
        <Card>
          <QuickMessagePanel role={UserRole.SHIPPER} currentUserId={trip.shipperId} messages={trip.messages} onSend={handleSendMessage} isSending={isSendingMessage || isCancelled || isDelivered} newMessageIds={newMessageIds} />
        </Card>
      </div>

      {isCash && isDelivered && (
        <div role="status" style={{ padding: 16, borderRadius: 12, backgroundColor: 'rgba(16,185,129,0.08)', border: '1px solid var(--color-success)', fontWeight: 700, textAlign: 'center' }}>
          {t('payments.cash.paidToCarrier', { amount: formatAmount(trip.finalPrice) })}
        </div>
      )}

      {isCancelled ? (
        <div style={{ padding: 16, backgroundColor: 'rgba(229,62,62,0.1)', color: 'var(--color-error)', borderRadius: 8, fontWeight: 'bold', textAlign: 'center' }}>
          {t('trips.cancelled')}
          {trip.cancellation?.reason === 'COMMISSION_NOT_PAID' && (
            <div style={{ fontWeight: 400, marginTop: 6, fontSize: 14 }}>{t('notifications.types.COMMISSION_EXPIRED.body')}</div>
          )}
        </div>
      ) : !isDelivered && (
        canCancel ? (
          <Button variant="danger" style={{ width: '100%' }} onClick={() => setIsCancelOpen(true)}>
            {t('trips.cancel')}
          </Button>
        ) : (
          <p className="text-helper" style={{ fontSize: 12, textAlign: 'center' }}>
            {t('trips.cannotCancel')}
          </p>
        )
      )}

      {isDelivered && !trip.isRated && (<Card variant="dark">
        <h3 style={{ marginBottom: 16, color: 'white' }}>{t('trips.completed')}</h3>
        <p style={{ color: 'rgba(255,255,255,0.8)', marginBottom: 16 }}>{t('trips.rateCarrierPrompt')}</p>
        <Button style={{ width: '100%' }} onClick={() => navigate(`/app/trips/${trip.id}/rating`)}>{t('trips.rate')}</Button>
      </Card>)}

      <CancelTripModal isOpen={isCancelOpen} onClose={() => setIsCancelOpen(false)} trip={trip} role="SHIPPER" />
    </div>);
};
