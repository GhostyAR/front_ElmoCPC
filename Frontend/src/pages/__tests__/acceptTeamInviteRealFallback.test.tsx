import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useSearchParams } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import AcceptTeamInvite from "../AcceptTeamInvite";

const { acceptInviteService, rejectInviteService } = vi.hoisted(() => ({
  acceptInviteService: vi.fn(),
  rejectInviteService: vi.fn(),
}));

vi.mock("@/services/mock/flags", () => ({ USE_MOCKS: false }));
vi.mock("@/services/teamService", () => ({
  acceptInviteService,
  rejectInviteService,
}));

beforeEach(() => {
  localStorage.clear();
  acceptInviteService.mockReset();
  rejectInviteService.mockReset();
});

it("routes anonymous real-mode acceptance through login without losing the invite", async () => {
  acceptInviteService.mockRejectedValue({ response: { status: 401 } });

  function LoginDestination() {
    const [params] = useSearchParams();
    return <span>{params.get("invite")}</span>;
  }

  render(
    <MemoryRouter initialEntries={["/accept-invite?token=a%26b%2Fc"]}>
      <Routes>
        <Route path="/accept-invite" element={<AcceptTeamInvite />} />
        <Route path="/login" element={<LoginDestination />} />
      </Routes>
    </MemoryRouter>
  );

  fireEvent.click(screen.getByRole("button", { name: "قبول دعوت" }));

  expect(await screen.findByText("a&b/c")).toBeInTheDocument();
  expect(acceptInviteService).toHaveBeenCalledWith("a&b/c");
});

it("keeps the real-mode fallback for unknown structured reject errors", async () => {
  rejectInviteService.mockRejectedValue({
    messages: { invitation: ["پاسخ ساختاریافته سرویس"] },
  });

  render(
    <MemoryRouter initialEntries={["/accept-invite?token=test-token"]}>
      <AcceptTeamInvite />
    </MemoryRouter>
  );

  fireEvent.click(screen.getByRole("button", { name: "رد کردن" }));

  expect(await screen.findByText("پاسخ ساختاریافته سرویس")).toBeInTheDocument();
});
