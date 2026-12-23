import { useState } from 'react';
import { paymentService } from '../../services/api';
import { toUserMessage } from '../../utils/errors';

/**
 * Opens a MyFatoorah payment page (§19, §20.4): creates the payment (or gets
 * the open one back) and sends the browser there. MyFatoorah then returns the
 * user to /payment/return, which confirms it through checkPayment.
 */
export const usePaymentStart = () => {
    const [isStarting, setIsStarting] = useState(false);
    const [error, setError] = useState('');
    const [failure, setFailure] = useState(null);

    const start = async (input) => {
        setError('');
        setFailure(null);
        setIsStarting(true);
        try {
            const url = await paymentService.startPayment(input);
            window.location.assign(url);
            // Stay "starting" while the browser leaves the page.
        } catch (err) {
            setError(toUserMessage(err));
            setFailure(err);
            setIsStarting(false);
        }
    };

    return { start, isStarting, error, failure };
};
