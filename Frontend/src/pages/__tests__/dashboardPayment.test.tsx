import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { clearSession, saveSession } from "@/services/authSession";
import Dashboard from "../Dashboard";

const { getData, postImageData } = vi.hoisted(() => ({
  getData: vi.fn(),
  postImageData: vi.fn(),
}));

vi.mock("@/services/mock/flags", () => ({ USE_MOCKS: false }));
vi.mock("@/services/services", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/services/services")>(),
  getData,
  postImageData,
}));

const uploadButton = { name: "آپلود فیش" };
const paymentTeam = {
  id: 8,
  name: "تیم پرداخت",
  status: "waiting_for_payment",
  creator_id: 1,
  wants_clothing: true,
  members: [
    { id: 1, first_name: "کاپیتان", tshirt_size: "L" },
    { id: 20, userId: 2, first_name: "نورا", tshirt_size: null },
    { id: 3, first_name: "سارا", tshirt_size: "M" },
  ],
};

beforeEach(() => {
  getData.mockReset();
  postImageData.mockReset();
  clearSession();
  saveSession({
    id: 2, first_name: "نورا", last_name: "تست", email: "member@example.test",
    phone: "09123456789", access_token: "test-token", refresh_token: "test-refresh",
  });
});

it.each([
  { team: null, loadedText: "شما هنوز تیمی ندارید" },
  {
    team: { ...paymentTeam, members: [{ id: 2, userId: 4 }] },
    loadedText: "اعضای تیم",
  },
])("hides receipt controls from users outside the confirmed roster", async ({ team, loadedText }) => {
  getData.mockImplementation(async ({ endPoint }) => ({
    data: endPoint === "/v1/user/teams" ? team : [],
  }));
  render(<MemoryRouter><Dashboard /></MemoryRouter>);

  fireEvent.click(await screen.findByRole("tab", { name: "تیم من" }));
  await screen.findByText(loadedText);
  expect(screen.queryByRole("button", uploadButton)).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("tab", { name: "خانه" }));
  expect(screen.queryByRole("button", uploadButton)).not.toBeInTheDocument();
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(postImageData).not.toHaveBeenCalled();
});

it("itemizes the same total across the dashboard and lets a confirmed member upload", async () => {
  let team = paymentTeam;
  getData.mockImplementation(async ({ endPoint }) => ({
    data: endPoint === "/v1/user/teams" ? team : [],
  }));
  postImageData.mockImplementation(async () => {
    team = { ...team, status: "receipt_pending" };
  });
  render(<MemoryRouter><Dashboard /></MemoryRouter>);

  await screen.findByRole("button", uploadButton);
  for (const amount of ["۱٬۲۰۰٬۰۰۰ تومان", "۲٬۴۰۰٬۰۰۰ تومان"]) {
    expect(screen.getAllByText(amount).length).toBeGreaterThan(0);
  }
  expect(screen.getByText("۲ نفر × ۶۰۰٬۰۰۰ تومان")).toBeInTheDocument();
  expect(screen.getByText("6104331215648305")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("tab", { name: "تیم من" }));
  expect(screen.getByText("۲٬۴۰۰٬۰۰۰ تومان")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", uploadButton));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText("۲٬۴۰۰٬۰۰۰ تومان")).toBeInTheDocument();

  const receipt = new File(["receipt"], "receipt.png", { type: "image/png" });
  fireEvent.change(document.getElementById("receipt-input")!, { target: { files: [receipt] } });
  fireEvent.click(dialog.getByRole("button", { name: "آپلود فایل" }));
  expect(postImageData).toHaveBeenCalledWith({
    endPoint: "/v1/user/teams/8/upload-receipt",
    data: expect.any(FormData),
  });
  expect(postImageData.mock.calls[0][0].data.get("receipt")).toBe(receipt);
  expect(await screen.findAllByText("در انتظار تایید فیش")).not.toHaveLength(0);
  expect(screen.queryByRole("button", uploadButton)).not.toBeInTheDocument();
});
