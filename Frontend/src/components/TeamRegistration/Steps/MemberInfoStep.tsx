import { Formik, Form } from "formik";
import { useState } from "react";
import { User, ArrowLeft } from "lucide-react";
import FormHeader from "../Common/FormHeader";
import InviteEmailField, { type InviteLookupStatus } from "../FormControls/InviteEmailField";
import { inviteEmailSchema } from "../FormControls/inviteEmailSchema";
import type { InviteRecipient } from "@/types/teamTypes";
import { toast } from "sonner";

interface MemberInfoStepProps {
  memberType: string;
  memberNumber: number;
  initialValues: InviteRecipient;
  onSubmit: (values: InviteRecipient) => void;
  onBack: () => void;
  isSubmitting: boolean;
  backButtonText: string;
  teamId: number | null;
}

const MemberInfoStep = ({
  memberType,
  memberNumber,
  initialValues,
  onSubmit,
  onBack,
  isSubmitting,
  backButtonText,
  teamId,
}: MemberInfoStepProps) => {
  const [eligibility, setEligibility] = useState<InviteLookupStatus>("idle");
  const [eligibilityEmail, setEligibilityEmail] = useState("");
  const handleSubmit = async (values: InviteRecipient) => {
    const email = values.email.trim().toLowerCase();
    if (!teamId || eligibility !== "eligible" || eligibilityEmail.trim().toLowerCase() !== email) {
      toast.error("ابتدا ایمیل را بررسی و تأیید کنید");
      return;
    }
    await onSubmit({ email: values.email.trim() });
  };
  return (
    <Formik
      initialValues={initialValues}
      validationSchema={inviteEmailSchema}
      onSubmit={handleSubmit}
      enableReinitialize
    >
      {({ isSubmitting: formSubmitting }) => (
        <Form noValidate>
          <FormHeader
            icon={User}
            title={`عضو ${memberType}`}
            description={`ایمیل عضو ${memberType} را وارد کنید`}
          />

          <InviteEmailField
            id={`member-${memberNumber}-email`}
            teamId={teamId}
            onEligibilityChange={(status, email) => {
              setEligibility(status);
              setEligibilityEmail(email);
            }}
          />

          <div className="form-actions form-actions-fill">
            <button
              type="button"
              onClick={onBack}
              className="btn btn-ghost btn-lg"
            >
              {memberNumber === 1 ? (
                <>{backButtonText}</>
              ) : (
                <>
                  <ArrowLeft className="icon" aria-hidden="true" />
                  {backButtonText}
                </>
              )}
            </button>

            <button
              type="submit"
              disabled={formSubmitting || isSubmitting || (Boolean(eligibilityEmail) && eligibility !== "eligible")}
              className="btn btn-yellow btn-lg"
            >
              {formSubmitting || isSubmitting ? "در حال ذخیره..." : "ذخیره و ادامه"}
            </button>
          </div>
        </Form>
      )}
    </Formik>
  );
};

export default MemberInfoStep;
