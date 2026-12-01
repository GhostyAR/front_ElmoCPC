import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import Admin from "../Admin";
import useUserStore from "@/store/userStore/userStore";

const { fetchUsersService, fetchTeamsService } = vi.hoisted(() => ({
  fetchUsersService: vi.fn(),
  fetchTeamsService: vi.fn(),
}));

vi.mock("@/services/mock/flags", () => ({ USE_MOCKS: true }));
vi.mock("@/services/adminServices", () => ({
  fetchUsersService,
  fetchTeamsService,
  approveTeamService: vi.fn(),
  rejectTeamService: vi.fn(),
  verifyReceiptService: vi.fn(),
  fetchPendingReceiptsService: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/services/authSession", () => ({
  getAccessToken: () => "test-token",
  clearSession: vi.fn(),
}));
vi.mock("@/services/mock/mockData", () => ({ isMockAdmin: () => true }));

const user = {
  id: 1, first_name: "Test", last_name: "User", email: "test@example.com",
  phone: "123", tshirt_size: "M", university: "", student_number: "",
  national_code: "", email_verified: true, created_at: "", updated_at: "",
};

beforeEach(() => {
  fetchUsersService.mockReset().mockResolvedValue([user]);
  fetchTeamsService.mockReset().mockResolvedValue([]);
  localStorage.setItem("elmocpc:mock:access_token", "test-token");
  useUserStore.setState({ authUser: { id: 1 } as never });
});

describe("admin T-shirt summary", () => {
  it("keeps users visible and reports unavailable when teams fail", async () => {
    let rejectTeams!: (reason: Error) => void;
    fetchTeamsService
      .mockResolvedValueOnce([])
      .mockImplementationOnce(() => new Promise((_, reject) => { rejectTeams = reject; }));
    render(<MemoryRouter><Admin /></MemoryRouter>);
    fireEvent.click(await screen.findByText("مدیریت کاربران"));
    expect(await screen.findByText("test@example.com")).toBeInTheDocument();
    expect(screen.getByText("در حال دریافت آمار سفارش تی‌شرت...")).toBeInTheDocument();
    rejectTeams(new Error("team fetch failed"));
    expect(await screen.findByText("آمار سفارش تی‌شرت در دسترس نیست.")).toBeInTheDocument();
  });

  it("shows zeroes when both endpoints return successful empty results", async () => {
    fetchUsersService.mockResolvedValue([]);
    fetchTeamsService.mockResolvedValue([]);
    render(<MemoryRouter><Admin /></MemoryRouter>);
    fireEvent.click(await screen.findByText("مدیریت کاربران"));
    expect(await screen.findAllByText("۰")).toHaveLength(8);
    expect(screen.queryByText("آمار سفارش تی‌شرت در دسترس نیست.")).not.toBeInTheDocument();
  });

  it("stops the summary loading state when users fail while teams are pending", async () => {
    fetchUsersService.mockRejectedValue(new Error("users fetch failed"));
    fetchTeamsService
      .mockResolvedValueOnce([])
      .mockImplementationOnce(() => new Promise(() => {}));
    render(<MemoryRouter><Admin /></MemoryRouter>);
    fireEvent.click(await screen.findByText("مدیریت کاربران"));
    expect(await screen.findByText("آمار سفارش تی‌شرت در دسترس نیست.")).toBeInTheDocument();
  });
});
