// src/pages/Dashboard/components/OverviewSection/PaymentInfoSection.tsx
import { Receipt, Upload } from "lucide-react";
import PaymentBreakdown, { type DashboardPayment } from "../Common/PaymentBreakdown";

interface PaymentInfoSectionProps {
  paymentInfo: DashboardPayment;
  onUploadReceipt: () => void;
}

const PaymentInfoSection = ({
  paymentInfo,
  onUploadReceipt,
}: PaymentInfoSectionProps) => {
  return (
    <section className="card payment-card stack" aria-labelledby="payment-title">
      <div className="row">
        <span className="stat-icon is-yellow" aria-hidden="true">
          <Receipt className="icon" />
        </span>
        <h2 className="card-title" id="payment-title">
          آپلود فیش پرداخت
        </h2>
      </div>

      <PaymentBreakdown payment={paymentInfo} />
      <div>
        <button type="button" className="btn btn-secondary" onClick={onUploadReceipt}>
          <Upload className="icon-sm" aria-hidden="true" />
          آپلود فیش
        </button>
      </div>
    </section>
  );
};

export default PaymentInfoSection;
