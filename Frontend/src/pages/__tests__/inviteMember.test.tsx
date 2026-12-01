import source from "../inviteMember.tsx?raw";
import { act, fireEvent, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import BuildTeam from "../BuildTeam";
import InviteMember from "../inviteMember";

import { loginService, verifyOtpLoginService } from "@/services/authService";
import { useState } from "react";
import { useTeamRegistration } from "@/hooks/TeamRegistration/useTeamRegistration";
import * as teamService from "@/services/teamService";
import { createTeamService, deleteTeamService } from "@/services/teamService";
import { getWizardStorageKey, saveSession } from "@/services/authSession";
import { readMockState } from "@/services/mock/mockData";
vi.mock("@/services/mock/flags", () => ({ USE_MOCKS: true }));
vi.mock("@/services/mock/helpers", async original => ({
  ...await original<typeof import("@/services/mock/helpers")>(), delay: async () => {},
}));

describe("InviteMember design shell", () => {
  it("renders labeled design inputs and actions", () => {
    const { container } = render(
      <MemoryRouter>
        <InviteMember />
      </MemoryRouter>
    );

    expect(screen.getByText("دعوت عضو جدید")).toBeInTheDocument();
    expect(container.querySelectorAll("form input, form select, form textarea")).toHaveLength(1);
    expect(screen.getByRole("main")).toHaveAttribute("dir", "rtl");
    expect(screen.getByLabelText("ایمیل")).toHaveAttribute("dir", "ltr");
    expect(container.querySelector(".auth-card")).toBeInTheDocument();
    expect(container.querySelector(".btn.btn-yellow")).toBeInTheDocument();
    expect(container.querySelector(".btn.btn-ghost")).toBeInTheDocument();
    expect(container.querySelectorAll(".corner-logo")).toHaveLength(2);
  });

  it("renders required-field errors outside the floating label wrappers", async () => {
    const { container } = render(
      <MemoryRouter>
        <InviteMember />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole("button", { name: "ارسال دعوت" }));

    await screen.findByText("ایمیل الزامی است");
    expect(container.querySelectorAll(".fl + .field-error")).toHaveLength(1);
    expect(screen.getByLabelText("ایمیل")).toHaveAccessibleDescription("ایمیل الزامی است");
  });

  it("does not use the old background or hardcoded brand colors", () => {
    expect(source).not.toMatch(/BG\.png|#00274D|#FFD500|rounded-3xl|CustomInput/);
  });
});

it("sends a standalone invite from the signed-in captain's team with no wizard draft", async () => {
  localStorage.clear();
  const email = "draft@example.test";
  await loginService({ email });
  saveSession((await verifyOtpLoginService({ email, code: "111111" })).data);
  render(<MemoryRouter><InviteMember /></MemoryRouter>);
  const recipient = "member-a@example.test";
  const invite = vi.spyOn(teamService, "inviteUserService");
  fireEvent.change(screen.getByLabelText("ایمیل"), { target: { value: recipient } });
  await screen.findByText("این ایمیل برای یک حساب تأییدشده ثبت شده است.");
  fireEvent.click(screen.getByRole("button", { name: "ارسال دعوت" }));
  await waitFor(() => expect(invite).toHaveBeenCalledWith("10", { members: [{ email: recipient }] }));
  await waitFor(() => expect(readMockState().invites).toContainEqual(expect.objectContaining({
    email: recipient, teamId: 10,
  })));
});

it("requires a fresh eligible lookup before enabling a standalone invite", async () => {
  localStorage.clear();
  const email = "draft@example.test";
  await loginService({ email });
  saveSession((await verifyOtpLoginService({ email, code: "111111" })).data);
  render(<MemoryRouter><InviteMember /></MemoryRouter>);

  const submit = screen.getByRole("button", { name: "ارسال دعوت" });
  expect(submit).toBeEnabled();
  const input = screen.getByLabelText("ایمیل");
  fireEvent.change(input, { target: { value: "member-a@example.test" } });
  expect(submit).toBeDisabled();
  fireEvent.blur(input);
  expect(await screen.findByText("این ایمیل برای یک حساب تأییدشده ثبت شده است.")).toHaveClass("field-success");
  expect(submit).toBeEnabled();

  fireEvent.change(input, { target: { value: "missing@example.test" } });
  fireEvent.blur(input);
  expect(submit).toBeDisabled();
  expect(await screen.findByText("حساب تأییدشده‌ای با این ایمیل پیدا نشد.")).toHaveClass("field-error");
});

it.each(["DRAFT@example.test", "accepted@example.test"])(
  "shows a red verification message and blocks sending for enrolled account %s", async (recipient) => {
    localStorage.clear();
    const email = "draft@example.test";
    await loginService({ email });
    saveSession((await verifyOtpLoginService({ email, code: "111111" })).data);
    render(<MemoryRouter><InviteMember /></MemoryRouter>);

    fireEvent.change(screen.getByLabelText("ایمیل"), { target: { value: recipient } });
    expect(await screen.findByText("این کاربر از قبل عضو یک تیم است.")).toHaveClass("field-error");
    expect(screen.getByRole("button", { name: "ارسال دعوت" })).toBeDisabled();
  },
);

it.each(["not_found", "unverified"] as const)("shows backend %s rejection and lets the unchanged email recover on retry", async (errorKey) => {
  localStorage.clear();
  const email = "draft@example.test";
  await loginService({ email });
  saveSession((await verifyOtpLoginService({ email, code: "111111" })).data);
  render(<MemoryRouter><InviteMember /></MemoryRouter>);

  const recipient = "member-a@example.test";
  const input = screen.getByLabelText("ایمیل");
  fireEvent.change(input, { target: { value: recipient } });
  await screen.findByText("این ایمیل برای یک حساب تأییدشده ثبت شده است.");

  const invite = vi.spyOn(teamService, "inviteUserService").mockRejectedValueOnce({
    response: { data: { messages: { email: { [errorKey]: "recipient is no longer eligible" } } } },
  });
  try {
    fireEvent.click(screen.getByRole("button", { name: "ارسال دعوت" }));
    await screen.findByText("حساب تأییدشده‌ای با این ایمیل پیدا نشد.");
    const retry = screen.getByRole("button", { name: "تلاش دوباره" });
    expect(retry).toBeEnabled();
    expect(retry.textContent).toBe("");
    expect(retry.querySelector("svg")).toHaveAttribute("aria-hidden", "true");

    fireEvent.click(screen.getByRole("button", { name: "تلاش دوباره" }));
    await screen.findByText("این ایمیل برای یک حساب تأییدشده ثبت شده است.");
    expect(screen.getByRole("button", { name: "ارسال دعوت" })).toBeEnabled();
  } finally {
    invite.mockRestore();
  }
});

it("shows red feedback and blocks Send for an existing pending invitation", async () => {
  localStorage.clear();
  const email = "draft@example.test";
  await loginService({ email });
  saveSession((await verifyOtpLoginService({ email, code: "111111" })).data);
  await teamService.inviteUserService("10", { members: [{ email: "member-a@example.test" }] });
  render(<MemoryRouter><InviteMember /></MemoryRouter>);

  fireEvent.change(screen.getByLabelText("ایمیل"), { target: { value: "MEMBER-A@example.test" } });
  expect(await screen.findByText("برای این ایمیل دعوت‌نامه‌ای در انتظار پاسخ است.")).toHaveClass("field-error");
  expect(screen.getByRole("button", { name: "ارسال دعوت" })).toBeDisabled();
});

it.each([
  ["is already in a team", "این کاربر از قبل عضو یک تیم است."],
  ["already has a pending invitation", "برای این ایمیل دعوت‌نامه‌ای در انتظار پاسخ است."],
])("shows the backend rejection when the recipient %s after verification", async (reason, message) => {
  localStorage.clear();
  const email = "draft@example.test";
  await loginService({ email });
  saveSession((await verifyOtpLoginService({ email, code: "111111" })).data);
  render(<MemoryRouter><InviteMember /></MemoryRouter>);

  const recipient = "member-a@example.test";
  fireEvent.change(screen.getByLabelText("ایمیل"), { target: { value: recipient } });
  await screen.findByText("این ایمیل برای یک حساب تأییدشده ثبت شده است.");

  const invite = vi.spyOn(teamService, "inviteUserService").mockRejectedValueOnce({
    response: { status: 409, data: { messages: { email: { [`${recipient} ${reason}`]: "" } } } },
  });
  try {
    const submit = screen.getByRole("button", { name: "ارسال دعوت" });
    fireEvent.click(submit);
    expect(await screen.findByText(message)).toHaveClass("field-error");
    expect(submit).toBeDisabled();
  } finally {
    invite.mockRestore();
  }
});

it("resumes the captain's own wizard and sends both invitations to its draft team", async () => {
  localStorage.clear();
  const email = "captain@example.test";
  await loginService({ email });
  saveSession((await verifyOtpLoginService({ email, code: "111111" })).data);
  const { data: team } = await createTeamService({ name: "Wizard team", description: "" });
  localStorage.setItem(getWizardStorageKey("teamId"), String(team.id));
  localStorage.setItem(getWizardStorageKey("currentStep"), "1");
  const members = [{ email: "member-a@example.test" }, { email: "member-b@example.test" }];
  localStorage.setItem(getWizardStorageKey("member1"), JSON.stringify({
    ...members[0], name: "Legacy name", phone: "09123456789",
  }));
  const { container } = render(<MemoryRouter><BuildTeam /></MemoryRouter>);
  for (const member of members) {
    const input = await screen.findByRole("textbox", { name: "ایمیل" });
    expect(container.querySelectorAll("form input, form select, form textarea")).toHaveLength(1);
    if (member === members[0]) expect(input).toHaveValue(member.email);
    fireEvent.change(input, { target: { value: member.email } });
    fireEvent.blur(input);
    await screen.findByText("این ایمیل برای یک حساب تأییدشده ثبت شده است.");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "ذخیره و ادامه" })); });
  }
  const review = await screen.findByRole("button", { name: "ارسال دعوت به اعضا" });
  expect(within(screen.getByRole("main")).queryByText("Legacy name")).not.toBeInTheDocument();
  expect(screen.getByText(members[0].email)).toBeInTheDocument();
  expect(screen.getByText(members[1].email)).toBeInTheDocument();
  const invite = vi.spyOn(teamService, "inviteUserService");
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  try {
    await act(async () => { fireEvent.click(review); });
    expect(invite).toHaveBeenCalledExactlyOnceWith(String(team.id), { members });
    expect(readMockState().invites.filter(i => i.teamId === team.id)).toHaveLength(2);
  } finally {
    invite.mockRestore();
    confirm.mockRestore();
  }
  await deleteTeamService(String(team.id));
  expect(localStorage.getItem(getWizardStorageKey("teamId"))).toBeNull();
});

it("rechecks restored wizard recipients before any review submission", async () => {
  localStorage.clear();
  const email = "captain@example.test";
  await loginService({ email });
  saveSession((await verifyOtpLoginService({ email, code: "111111" })).data);
  const { data: team } = await createTeamService({ name: "Protected wizard team", description: "" });
  localStorage.setItem(getWizardStorageKey("teamId"), String(team.id));
  localStorage.setItem(getWizardStorageKey("currentStep"), "3");
  localStorage.setItem(getWizardStorageKey("member1"), JSON.stringify({ email: "missing@example.test" }));
  localStorage.setItem(getWizardStorageKey("member2"), JSON.stringify({ email: "member-a@example.test" }));

  render(<MemoryRouter><BuildTeam /></MemoryRouter>);
  const invite = vi.spyOn(teamService, "inviteUserService");
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  try {
    const review = await screen.findByRole("button", { name: "ارسال دعوت به اعضا" });
    await act(async () => { fireEvent.click(review); });
    expect(invite).not.toHaveBeenCalled();
    expect(readMockState().invites.filter((item) => item.teamId === team.id)).toHaveLength(0);
  } finally {
    invite.mockRestore();
    confirm.mockRestore();
  }
  await deleteTeamService(String(team.id));
});

it("discards a saved team ID and invitee details belonging to a different team", async () => {
  localStorage.clear();
  const email = "captain@example.test";
  await loginService({ email });
  saveSession((await verifyOtpLoginService({ email, code: "111111" })).data);
  localStorage.setItem(getWizardStorageKey("teamId"), "10");
  localStorage.setItem(getWizardStorageKey("member1"), JSON.stringify({ name: "Unrelated" }));
  const { result } = renderHook(() => {
    const [step, setStep] = useState(0);
    return useTeamRegistration(step, setStep);
  }, { wrapper: MemoryRouter });
  await waitFor(() => expect(localStorage.getItem(getWizardStorageKey("teamId"))).toBeNull());
  expect(result.current.member1).toEqual({ email: "" });
});

it("shows the restored draft name and description when reloading the team edit step", async () => {
  localStorage.clear();
  const email = "captain@example.test";
  await loginService({ email });
  saveSession((await verifyOtpLoginService({ email, code: "111111" })).data);
  const { data: team } = await createTeamService({ name: "Returning team", description: "Saved draft" });
  localStorage.setItem(getWizardStorageKey("teamId"), String(team.id));
  localStorage.setItem(getWizardStorageKey("currentStep"), "0");
  render(<MemoryRouter><BuildTeam /></MemoryRouter>);
  await waitFor(() => expect(screen.getByLabelText("نام تیم")).toHaveValue("Returning team"));
  expect(screen.getByLabelText("توضیحات تیم (اختیاری)")).toHaveValue("Saved draft");
});

it("lets a captain retry a rejected draft rename and advance after choosing a unique name", async () => {
  localStorage.clear();
  const email = "draft@example.test";
  await loginService({ email });
  saveSession((await verifyOtpLoginService({ email, code: "111111" })).data);
  localStorage.setItem(getWizardStorageKey("teamId"), "10");
  localStorage.setItem(getWizardStorageKey("currentStep"), "0");
  render(<MemoryRouter><BuildTeam /></MemoryRouter>);
  const name = await screen.findByRole("textbox", { name: "نام تیم" });
  const submit = screen.getByRole("button", { name: "ادامه" });
  fireEvent.change(name, { target: { value: "مدار" } });
  await act(async () => { fireEvent.click(submit); });
  expect(submit).toBeEnabled();
  expect(readMockState().teams.find(team => team.id === 10)?.name).toBe("پیش‌نویس");
  fireEvent.change(name, { target: { value: "Unique draft name" } });
  fireEvent.click(submit);
  await waitFor(() => expect(localStorage.getItem(getWizardStorageKey("currentStep"))).toBe("1"));
  expect(readMockState().teams.find(team => team.id === 10)?.name).toBe("Unique draft name");
});
