import { useEffect, useState } from "react";
import { Formik, Form } from "formik";
import { UserPlus, Send, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { useNavigate, useSearchParams } from "react-router-dom";
import { USE_MOCKS } from "@/services/mock/flags";
import { getTeamForDashboardService, inviteUserService, lookupInviteRecipientService } from "@/services/teamService";
import { getAccessToken, getWizardStorageKey } from "@/services/authSession";
import type { InviteRecipient } from "@/types/teamTypes";
import InviteEmailField from "@/components/TeamRegistration/FormControls/InviteEmailField";
import type { InviteLookupStatus } from "@/components/TeamRegistration/FormControls/InviteEmailField";
import { inviteEmailSchema } from "@/components/TeamRegistration/FormControls/inviteEmailSchema";
import ELMOCPC from "@/assets/ELMOCPC.svg";
import CESA from "@/assets/CESA.svg";

function InviteMember() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const requestedTeam = params.get("teamId");
  const storedTeam = localStorage.getItem(getWizardStorageKey("teamId"));
  const [teamId, setTeamId] = useState<string | null>(requestedTeam || storedTeam);
  const [eligibility, setEligibility] = useState<InviteLookupStatus>("idle");
  const [eligibilityEmail, setEligibilityEmail] = useState("");
  const [lookupOverride, setLookupOverride] = useState<{
    status: InviteLookupStatus;
    email: string;
    token: number;
  }>();

  useEffect(() => {
    if (teamId || !getAccessToken()) return;
    getTeamForDashboardService().then((team) => setTeamId(team?.id ?? null)).catch(() => setTeamId(null));
  }, [teamId]);

  const initialValues: InviteRecipient = { email: "" };

  const showRecipientRejection = (status: "missing" | "already_in_team" | "already_invited", email: string) => {
    setLookupOverride((previous) => ({
      status,
      email: email.trim(),
      token: (previous?.token ?? 0) + 1,
    }));
  };

  const handleInviteMember = async ({ email }: InviteRecipient) => {
    try {
      setIsSubmitting(true);

      const token = getAccessToken();
      if (!token) {
        toast.error("توکن یافت نشد. لطفا دوباره وارد شوید.");
        navigate("/login");
        return;
      }

      const resolvedTeamId = teamId || (USE_MOCKS ? (await getTeamForDashboardService())?.id : null);

      if (!resolvedTeamId || (requestedTeam && requestedTeam !== resolvedTeamId)) {
        toast.error("تیم یافت نشد. لطفا ابتدا تیم ایجاد کنید.");
        navigate("/dashboard");
        return;
      }

      const recipient = email.trim();
      const lookup = eligibility === "eligible" && eligibilityEmail === recipient
        ? { eligible: true }
        : await lookupInviteRecipientService(String(resolvedTeamId), recipient);
      if (!lookup.eligible) {
        showRecipientRejection(lookup.reason ?? "missing", recipient);
        return;
      }
      await inviteUserService(String(resolvedTeamId), { members: [{ email: recipient }] });

      toast.success("دعوت با موفقیت ارسال شد!");

      setTimeout(() => {
        navigate("/dashboard");
      }, 1500);
    } catch (error: any) {
      console.error("❌ خطا در ارسال دعوت:", error);

      const emailMessages = error?.response?.data?.messages?.email ?? error?.messages?.email;
      const address = email.trim().toLowerCase();
      if (emailMessages && (
        Object.hasOwn(emailMessages, "already_in_team") ||
        Object.hasOwn(emailMessages, `${address} is already in a team`) ||
        Object.hasOwn(emailMessages, `${address} is already a member`)
      )) {
        showRecipientRejection("already_in_team", email);
        return;
      }
      if (emailMessages && (
        Object.hasOwn(emailMessages, "already_invited") ||
        Object.hasOwn(emailMessages, `${address} already has a pending invitation`)
      )) {
        showRecipientRejection("already_invited", email);
        return;
      }
      if (emailMessages && ("not_found" in emailMessages || "unverified" in emailMessages)) {
        showRecipientRejection("missing", email);
        toast.error("این ایمیل برای یک حساب تأییدشده ثبت نشده است.");
        return;
      }

      if (error.response?.status === 400) {
        const errorMessage =
          error.response?.data?.message || error.response?.data?.error;
        toast.error(errorMessage || "خطا در اطلاعات وارد شده");
      } else {
        toast.error(
          error?.message || "خطا در ارسال دعوت. لطفا دوباره تلاش کنید"
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page" dir="rtl">
      <section className="auth-card" aria-labelledby="invite-title">
        <header className="form-header">
          <span className="form-icon" aria-hidden="true">
            <UserPlus className="icon-lg" />
          </span>
          <h1 className="form-title" id="invite-title">
            دعوت عضو جدید
          </h1>
          <p className="form-desc">
            ایمیل هم‌تیمی‌تان را وارد کنید تا دعوت‌نامه برای او ارسال شود.
          </p>
        </header>

        <Formik
          initialValues={initialValues}
          validationSchema={inviteEmailSchema}
          onSubmit={handleInviteMember}
        >
          {({ isSubmitting: formSubmitting }) => (
            <Form noValidate>
              <div className="form-stack">
                <InviteEmailField
                  id="invite-email"
                  teamId={teamId}
                  disabled={isSubmitting}
                  statusOverride={lookupOverride}
                  onEligibilityChange={(status, email) => {
                    setEligibility(status);
                    setEligibilityEmail(email);
                  }}
                />

                <div className="form-actions form-actions-fill">
                  <button
                    type="submit"
                    className="btn btn-yellow btn-lg"
                    disabled={formSubmitting || isSubmitting || (Boolean(eligibilityEmail) && eligibility !== "eligible")}
                  >
                    <Send className="icon-sm" aria-hidden="true" />
                    {formSubmitting || isSubmitting
                      ? "در حال ارسال..."
                      : "ارسال دعوت"}
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-lg"
                    onClick={() => navigate("/dashboard")}
                  >
                    <ArrowLeft className="icon-sm" aria-hidden="true" />
                    بازگشت
                  </button>
                </div>
              </div>
            </Form>
          )}
        </Formik>
      </section>

      <a href="/">
        <img
          className="corner-logo corner-logo-start"
          src={ELMOCPC}
          alt="ELMOCPC"
        />
      </a>
      <img className="corner-logo corner-logo-end" src={CESA} alt="CESA" />
    </main>
  );
}

export default InviteMember;
