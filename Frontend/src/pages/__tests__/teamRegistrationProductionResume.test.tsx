import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import BuildTeam from "../BuildTeam";
import { saveSession } from "@/services/authSession";

const { createTeamService, getTeamService, inviteUserService, updateTeamService } = vi.hoisted(() => ({
  createTeamService: vi.fn(),
  getTeamService: vi.fn(),
  inviteUserService: vi.fn(),
  updateTeamService: vi.fn(),
}));

vi.mock("@/services/mock/flags", () => ({ USE_MOCKS: false }));
vi.mock("@/services/teamService", () => ({
  createTeamService,
  getTeamService,
  inviteUserService,
  updateTeamService,
}));

beforeEach(() => {
  localStorage.clear();
  getTeamService.mockReset();
  createTeamService.mockReset();
  updateTeamService.mockReset();
  inviteUserService.mockReset();
  localStorage.setItem("access_token", "verified-session");
  saveSession({
    id: 7,
    first_name: "Captain",
    last_name: "User",
    email: "captain@example.test",
    phone: "09123456789",
    access_token: "verified-session",
    refresh_token: "refresh-session",
  });
  localStorage.setItem("teamId", "42");
  localStorage.setItem("teamInfo", JSON.stringify({
    teamName: "Saved team",
    teamDescription: "Saved description",
  }));
  localStorage.setItem("member1", JSON.stringify({ email: "one@example.test" }));
  localStorage.setItem("member2", JSON.stringify({ email: "two@example.test" }));
  localStorage.setItem("currentStep", "0");
  getTeamService.mockResolvedValue({
    id: 42,
    name: "Saved team",
    description: "Saved description",
    creator_id: 7,
    status: "draft",
    members: [],
  });
  updateTeamService.mockResolvedValue({
    id: 42,
    name: "Renamed team",
    description: "Saved description",
    creator_id: 7,
    status: "draft",
    members: [],
  });
});

it("resumes a production draft and updates its saved team instead of creating another", async () => {
  render(<MemoryRouter><BuildTeam /></MemoryRouter>);

  const name = await screen.findByLabelText("نام تیم");
  fireEvent.change(name, { target: { value: "Renamed team" } });
  fireEvent.click(screen.getByRole("button", { name: "ادامه" }));

  await waitFor(() => expect(updateTeamService).toHaveBeenCalledWith("42", {
    name: "Renamed team",
    description: "Saved description",
  }));
  expect(createTeamService).not.toHaveBeenCalled();
  expect(await screen.findByRole("heading", { name: "عضو دوم" })).toBeInTheDocument();
});

it("keeps the saved production draft blocked when verification is temporarily unavailable", async () => {
  getTeamService.mockRejectedValueOnce(new Error("network unavailable"));

  render(<MemoryRouter><BuildTeam /></MemoryRouter>);

  expect(await screen.findByRole("alert")).toHaveTextContent("پیش‌نویس تیم");
  expect(localStorage.getItem("teamId")).toBe("42");
  expect(screen.queryByLabelText("نام تیم")).not.toBeInTheDocument();
});
