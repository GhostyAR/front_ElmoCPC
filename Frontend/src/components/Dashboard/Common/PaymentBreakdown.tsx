import { TEAM_REGISTRATION_FEE } from "@/utils/teamPayment";
import { USE_MOCKS } from "@/services/mock/flags";
import MockPaymentInstructions from "./MockPaymentInstructions";

export type DashboardPayment = {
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
          <p className="payment-amount">{formatTomans(TEAM_REGISTRATION_FEE)}</p>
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
