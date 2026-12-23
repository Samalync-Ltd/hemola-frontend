// The page MyFatoorah sends the user back to (/payment/return).
export default {
    pageTitle: { ar: 'نتيجة الدفع', en: 'Payment result' },
    checking: { ar: 'جارٍ التحقق من عملية الدفع…', en: 'Checking your payment…' },
    paid: { ar: 'تم الدفع بنجاح', en: 'Payment successful' },
    amount: { ar: 'المبلغ: {amount}', en: 'Amount: {amount}' },
    failed: { ar: 'لم تكتمل عملية الدفع', en: 'The payment was not completed' },
    tryAgain: { ar: 'حاول مرة أخرى', en: 'Try again' },
    expired: { ar: 'انتهت صلاحية عملية الدفع', en: 'The payment has expired' },
    mismatch: { ar: 'حدثت مشكلة في عملية الدفع، تواصل مع الدعم', en: 'There was a problem with the payment. Please contact support.' },
    stillPending: { ar: 'ما زالت عملية الدفع قيد المعالجة', en: 'Your payment is still being processed' },
    notFound: { ar: 'لم نجد عملية الدفع هذه.', en: 'We couldn’t find this payment.' },
    checkFailed: { ar: 'تعذّر التحقق من الدفع الآن.', en: 'We couldn’t check the payment right now.' },
    checkAgain: { ar: 'تحقق مرة أخرى', en: 'Check again' },
    toWallet: { ar: 'الذهاب إلى المحفظة', en: 'Go to wallet' },
    toHome: { ar: 'العودة إلى الرئيسية', en: 'Back to home' },

    // Starting a payment (§20.4).
    notReady: { ar: 'صفحة الدفع غير جاهزة بعد. حاول مرة أخرى بعد قليل.', en: 'The payment page isn’t ready yet. Please try again in a moment.' },
    opening: { ar: 'جارٍ فتح صفحة الدفع…', en: 'Opening the payment page…' },
    // After paying: what the payment was for.
    commissionDone: { ar: 'تم تأكيد الرحلة', en: 'The trip is confirmed' },
    debtDone: { ar: 'تم سداد المستحقات', en: 'Your dues are paid' },
    willRefund: { ar: 'سيتم استرداد المبلغ', en: 'The amount will be refunded' },
    toTrip: { ar: 'عرض الرحلة', en: 'View the trip' },
    toAccount: { ar: 'الذهاب إلى حسابي', en: 'Go to my account' },

    // Dues owed to the platform (outstandingDebt), either side (§20.4).
    debt: {
        amount: { ar: 'عليك مستحقات للمنصة: {amount} ر.س', en: 'You owe the platform {amount} SAR' },
        pay: { ar: 'ادفع المستحقات', en: 'Pay your dues' },
        hintShipper: { ar: 'لن تتمكن من قبول عروض جديدة حتى تدفعها.', en: 'You can’t accept new offers until you pay it.' },
        hintCarrier: { ar: 'لن تتمكن من قبول شحنات جديدة أو سحب رصيد حتى تدفعها.', en: 'You can’t take new shipments or withdraw until you pay it.' },
        tooLarge: { ar: 'المبلغ المستحق أكبر من الحد المسموح للدفع الإلكتروني. تواصل مع الدعم.', en: 'The amount is above the online payment limit. Please contact support.' },
    },

    // Cash trips: the shipper pays the carrier at delivery (§20.1).
    cash: {
        beforeAccept: { ar: 'الدفع كاش للناقل عند التسليم: {amount} ر.س', en: 'Pay the carrier in cash on delivery: {amount} SAR' },
        paidToCarrier: { ar: 'المبلغ المدفوع كاش للناقل: {amount} ر.س', en: 'Paid in cash to the carrier: {amount} SAR' },
        collectFromShipper: { ar: 'استلم المبلغ كاش من صاحب الشحنة: {amount} ر.س', en: 'Collect the amount in cash from the shipper: {amount} SAR' },
        awaitingCarrier: { ar: 'بانتظار تأكيد الناقل', en: 'Waiting for the carrier to confirm' },
        awaitingCarrierHint: { ar: 'يظهر رقم الناقل وتفاصيل المواقع بعد أن يؤكد الرحلة، والمهلة حتى {time}.', en: 'The carrier’s number and the site details appear once they confirm the trip. Deadline: {time}.' },
        confirmed: { ar: 'تم تأكيد الرحلة', en: 'Trip confirmed' },
    },

    // The carrier's commission card (§20.1, §20.2).
    commission: {
        title: { ar: 'عمولة المنصة: {amount} ر.س', en: 'Platform commission: {amount} SAR' },
        timeLeft: { ar: 'الوقت المتبقي: {time}', en: 'Time left: {time}' },
        pay: { ar: 'ادفع العمولة لتأكيد الرحلة', en: 'Pay the commission to confirm the trip' },
        hint: { ar: 'بعد الدفع تتأكد الرحلة، ويظهر رقم صاحب الشحنة وتفاصيل المواقع.', en: 'Once you pay, the trip is confirmed and the shipper’s number and the site details appear.' },
        expired: { ar: 'انتهت مهلة دفع العمولة لهذه الرحلة.', en: 'The time to pay this trip’s commission has run out.' },
        stagesLocked: { ar: 'تُفعَّل مراحل الرحلة بعد دفع العمولة.', en: 'Trip stages unlock once the commission is paid.' },
        status: {
            PAID: { ar: 'تم دفع العمولة', en: 'Commission paid' },
            WAIVED: { ar: 'لا توجد عمولة على هذه الرحلة', en: 'No commission on this trip' },
            REFUND_DUE: { ar: 'سيتم استرداد العمولة', en: 'The commission will be refunded' },
            REFUNDED: { ar: 'تم استرداد العمولة', en: 'The commission was refunded' },
        },
        cancelledUnpaid: { ar: 'أُلغيت الرحلة لعدم دفع العمولة في الوقت المحدد.', en: 'The trip was cancelled because the commission wasn’t paid in time.' },
    },
};
