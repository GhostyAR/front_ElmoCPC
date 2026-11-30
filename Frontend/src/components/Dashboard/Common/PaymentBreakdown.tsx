import { MEMBER_CLOTHING_FEE, type TeamPayment } from "@/utils/teamPayment";
import { USE_MOCKS } from "@/services/mock/flags";
import MockPaymentInstructions from "./MockPaymentInstructions";

export type DashboardPayment = TeamPayment & {
  cardNumber: string;
  bankName: string;
};

const persianNumbers = new Intl.NumberFormat("fa-IR");
const formatTomans = (amount: number) => `${persianNumbers.format(amount)} تومان`;

export default function PaymentBreakdown({ payment }: { payment: DashboardPayment }) {
  return (
    <>
      {USE_MOCKS && <MockPaymentInstructions />}
      <div className="payment-grid">
        <div className="payment-cell">
          <p className="payment-label">هزینه ثبت‌نام تیم</p>
          <p className="payment-amount">{formatTomans(payment.registrationFee)}</p>
        </div>
        <div className="payment-cell">
          <p className="payment-label">هزینه لباس</p>
          <p className="payment-amount">{formatTomans(payment.clothingFee)}</p>
          <p className="payment-hint">
            {persianNumbers.format(payment.clothingCount)} نفر × {formatTomans(MEMBER_CLOTHING_FEE)}
          </p>
        </div>
        <div className="payment-cell">
          <p className="payment-label">مبلغ کل تیم</p>
          <p className="payment-amount">{formatTomans(payment.total)}</p>
        </div>
        {!USE_MOCKS && (
          <div className="payment-cell">
            <p className="payment-label">شماره کارت</p>
            <p className="payment-number" dir="ltr">{payment.cardNumber}</p>
            <p className="payment-bank">{payment.bankName}</p>
          </div>
        )}
      </div>
      {!USE_MOCKS && (
        <p className="payment-hint">
          کاپیتان مبلغ تیم را واریز می‌کند. هر عضو تأییدشده می‌تواند فیش را بارگذاری کند.
        </p>
      )}
    </>
  );
}
