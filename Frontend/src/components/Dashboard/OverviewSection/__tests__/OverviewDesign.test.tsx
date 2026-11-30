import { getTeamPayment } from "@/utils/teamPayment";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import TeamStatusInfo from "../TeamStatusInfo";

describe("TeamStatusInfo design classes", () => {
  it("renders the draft steps for an inherited object key", () => {
    const { container } = render(
      <TeamStatusInfo teamData={{ status: "constructor" }} />
    );
    expect(container.querySelector(".stat-icon.is-yellow")).toBeInTheDocument();
    expect(container.querySelector(".status-step")).toBeInTheDocument();
  });

  it("renders a submitted status with design card, steps, and alert", () => {
    const { container } = render(
      <TeamStatusInfo
        teamData={{ status: "submitted" }}
      />
    );

    expect(container.querySelector(".card.stack")).toBeInTheDocument();
    expect(container.querySelector(".stat-icon.is-cyan")).toBeInTheDocument();
    expect(container.querySelectorAll(".status-step")).toHaveLength(3);
    expect(container.querySelector(".alert.alert-info")).toBeInTheDocument();
    expect(container.innerHTML).not.toMatch(/bg-(yellow|blue|orange|purple|green|red)-/);
    expect(container.innerHTML).not.toMatch(/text-(yellow|blue|orange|purple|green|red)-/);
  });

  it("uses the waiting tone and explains who pays and uploads", () => {
    const { container } = render(
      <TeamStatusInfo
        teamData={{ status: "waiting_for_payment" }}
      />
    );

    expect(container.querySelector(".stat-icon.is-yellow")).toBeInTheDocument();
    expect(container.querySelector(".alert.alert-warning")).not.toBeInTheDocument();
    expect(container.textContent).toContain("هر عضو تأییدشده تیم می‌تواند فیش پرداخت را بارگذاری کند");
  });
});

import PaymentInfoSection from "../PaymentInfoSection";
import OverviewSection from "../OverviewSection";

describe("PaymentInfoSection design classes", () => {
  it("renders the design payment card and grid", () => {
    const { container } = render(
      <PaymentInfoSection
        paymentInfo={{
          ...getTeamPayment([{}, {}]),
          cardNumber: "6104-3387-4761-8581",
          bankName: "بانک ملت مهدی تقی دولابی",
        }}
        onUploadReceipt={vi.fn()}
      />
    );

    expect(container.querySelector(".card.payment-card")).toBeInTheDocument();
    expect(container.querySelector(".payment-grid")).toBeInTheDocument();
    expect(container.querySelectorAll(".payment-cell")).toHaveLength(4);
    expect(container.querySelector(".btn.btn-secondary")).toBeInTheDocument();
    expect(container.innerHTML).not.toMatch(/#FFD500|bg-orange|text-orange/);
  });

  it("hides receipt payment actions when the team is not waiting for payment", () => {
    const { container } = render(
      <OverviewSection
        userData={{ name: "نورا" }}
        teamData={{ status: "accepted", members: [] }}
        canUploadReceipt
        daysLeft={23}
        notifications={[]}
        onUploadReceipt={vi.fn()}
        paymentInfo={{
          ...getTeamPayment([{}, {}]),
          cardNumber: "6104-3387-4761-8581",
          bankName: "بانک ملت مهدی تقی دولابی",
        }}
      />
    );

    expect(container.querySelector(".payment-card")).not.toBeInTheDocument();
  });


});

import NotificationsList from "../NotificationsList";

describe("NotificationsList design classes", () => {
  it("renders the design empty state", () => {
    const { container } = render(<NotificationsList notifications={[]} />);

    expect(container.querySelector(".empty")).toBeInTheDocument();
    expect(container.querySelector(".empty-text")).toHaveTextContent(
      "اطلاعیه‌ای برای نمایش وجود ندارد"
    );
  });

  it("renders unread notifications as list rows with a badge", () => {
    const { container } = render(
      <NotificationsList
        notifications={[
          {
            id: 1,
            title: "اطلاعیه مهم",
            message: "زمان مسابقه تغییر کرد",
            type: "warning",
            date: "۱۴۰۴/۰۹/۰۱",
            read: false,
          },
        ]}
      />
    );

    expect(container.querySelector(".list-row")).toBeInTheDocument();
    expect(container.querySelector(".badge.badge-warning")).toHaveTextContent(
      "جدید"
    );
    expect(container.innerHTML).not.toMatch(/#FFD500|bg-white|text-gray/);
  });

  it("keeps the overview preview short and shows the full list in the announcements panel", () => {
    const notifications = [
      { id: 1, title: "اطلاعیه اول", message: "متن اول", type: "info" as const, date: "۱۴۰۴/۰۹/۰۱", read: true },
      { id: 2, title: "اطلاعیه دوم", message: "متن دوم", type: "info" as const, date: "۱۴۰۴/۰۹/۰۲", read: true },
      { id: 3, title: "اطلاعیه سوم", message: "متن سوم", type: "warning" as const, date: "۱۴۰۴/۰۹/۰۳", read: false },
      { id: 4, title: "اطلاعیه چهارم", message: "متن چهارم", type: "success" as const, date: "۱۴۰۴/۰۹/۰۴", read: true },
    ];
    const { container, rerender } = render(<NotificationsList notifications={notifications} />);

    expect(container.querySelectorAll(".list-row")).toHaveLength(3);
    expect(screen.getByRole("heading", { name: "آخرین اطلاعیه‌ها" })).toBeInTheDocument();

    rerender(<NotificationsList notifications={notifications} showAll />);

    expect(container.querySelectorAll(".list-row")).toHaveLength(4);
    expect(screen.getByRole("heading", { name: "اطلاعیه‌ها" })).toBeInTheDocument();
    expect(screen.getByText("اطلاعیه چهارم")).toBeInTheDocument();
  });
});
