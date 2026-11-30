// src/pages/Dashboard/components/OverviewSection/OverviewSection.tsx
import WelcomeBanner from "./WelcomeBanner.tsx";
import StatsCards from "./StatsCards.tsx";
import TeamStatusInfo from "./TeamStatusInfo";
import NotificationsList from "./NotificationsList.tsx";
import PaymentInfoSection from "./PaymentInfoSection.tsx";
import type { DashboardPayment } from "../Common/PaymentBreakdown";
import { getUserRegistrationStatus } from "@/services/teamService";

interface OverviewSectionProps {
  userData: any;
  teamData: any;
  daysLeft: number;
  notifications: any[];
  onUploadReceipt: () => void;
  canUploadReceipt: boolean;
  paymentInfo: DashboardPayment;
}

const OverviewSection = ({
  userData,
  teamData,
  daysLeft,
  notifications,
  onUploadReceipt,
  canUploadReceipt,
  paymentInfo,
}: OverviewSectionProps) => {
  return (
    <div className="stack-lg">
      <WelcomeBanner name={userData.name} />

      <StatsCards
        teamMembers={teamData?.members?.length || 0}
        daysLeft={daysLeft}
        registrationStatus={getUserRegistrationStatus(teamData)}
      />

      {canUploadReceipt && teamData?.status === "waiting_for_payment" && (
        <PaymentInfoSection
          paymentInfo={paymentInfo}
          onUploadReceipt={onUploadReceipt}
        />
      )}

      <TeamStatusInfo teamData={teamData} />

      <NotificationsList notifications={notifications} />
    </div>
  );
};

export default OverviewSection;
