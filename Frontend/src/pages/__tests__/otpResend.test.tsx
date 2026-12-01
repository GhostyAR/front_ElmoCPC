import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";
import { postData } from "@/services/services";
import Login from "../LogIn";
import SignUp from "../SignUp";

vi.mock("@/services/mock/flags", () => ({ USE_MOCKS: false }));
vi.mock("@/services/services", () => ({ postData: vi.fn() }));
vi.mock("@/components/ui/input-otp", () => ({
  InputOTP: () => null,
  InputOTPGroup: () => null,
  InputOTPSlot: () => null,
}));

const signupForm = {
  name: "Demo",
  familyName: "Student",
  email: "student@example.test",
  phone: "09123456789",
  national_code: "1234567890",
  tshirt_size: "M",
  university: "Demo University",
};

it.each([
  {
    flow: "login",
    Page: Login,
    form: { email: signupForm.email },
    submit: "دریافت کد تایید",
    payload: { email: signupForm.email },
  },
  {
    flow: "signup",
    Page: SignUp,
    form: signupForm,
    submit: "ثبت اطلاعات",
    payload: {
      first_name: signupForm.name,
      last_name: signupForm.familyName,
      email: signupForm.email,
      phone: signupForm.phone,
      national_code: signupForm.national_code,
      tshirt_size: signupForm.tshirt_size,
      university: signupForm.university,
    },
  },
])("requests another code through the $flow API when Resend is clicked", async ({ flow, Page, form, submit, payload }) => {
  const post = vi.mocked(postData);
  post.mockReset().mockResolvedValue({ status: 200, message: "OTP sent", data: null });
  const { container } = render(<MemoryRouter><Page /></MemoryRouter>);

  for (const [name, value] of Object.entries(form)) {
    fireEvent.change(container.querySelector(`[name="${name}"]`)!, { target: { value } });
  }
  fireEvent.click(screen.getByRole("button", { name: submit }));

  const resend = await screen.findByRole("button", { name: "ارسال مجدد کد تایید" });
  const expectedRequest = { endPoint: `/v1/auth/${flow}`, data: payload };
  expect(post).toHaveBeenCalledExactlyOnceWith(expectedRequest);
  fireEvent.click(resend);

  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(post).toHaveBeenNthCalledWith(2, expectedRequest);
});
