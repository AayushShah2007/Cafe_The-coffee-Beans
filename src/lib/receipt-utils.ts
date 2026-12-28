export {formatDate, formatTime, inrExact, inr, round2, toLocalISODate, daysAgo, monthStartISO, startOfDayISO} from './utils';

export const PAYMENT_LABEL_FALLBACK: Record<string, string> = {
  cash: 'Cash',
  upi: 'UPI',
  card: 'Card',
};
