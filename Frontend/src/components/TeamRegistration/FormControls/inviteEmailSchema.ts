import * as Yup from "yup";

export const inviteEmailSchema = Yup.object({
  email: Yup.string()
    .trim()
    .email("فرمت ایمیل معتبر نیست")
    .matches(/^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/, {
      message: "ایمیل معتبر وارد کنید",
      excludeEmptyString: true,
    })
    .required("ایمیل الزامی است"),
});
