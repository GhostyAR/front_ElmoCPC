// src/pages/TeamRegistration/hooks/useTeamRegistration.ts
import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { createTeamService, getTeamService, inviteUserService, lookupInviteRecipientService, updateTeamService } from "@/services/teamService";
import useUserStore from "@/store/userStore/userStore";
import { USE_MOCKS } from "@/services/mock/flags";
import { clearWizardDraft, getAccessToken, getWizardStorageKey } from "@/services/authSession";
import type { CreateTeamPayload, InviteRecipient } from "@/types/teamTypes";

interface TeamInfo {
  teamName: string;
  teamDescription: string;
}

export const useTeamRegistration = (
  currentStep: number,
  setCurrentStep: (step: number) => void
) => {
  const navigate = useNavigate();
  
  const [teamId, setTeamId] = useState<number | null>(null);
  const [teamInfo, setTeamInfo] = useState<TeamInfo>({
    teamName: "",
    teamDescription: "",
  });
  const [member1, setMember1] = useState<InviteRecipient>({ email: "" });
  const [member2, setMember2] = useState<InviteRecipient>({ email: "" });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [restoring, setRestoring] = useState(true);
  const [restoreError, setRestoreError] = useState(false);

  useEffect(() => {
    let active = true;
    const read = (field: string) => localStorage.getItem(getWizardStorageKey(field));
    async function restore() {
      const savedId = read("teamId");
      if (!savedId || !getAccessToken()) {
        clearWizardDraft();
        return;
      }

      const team = await getTeamService();
      if (!active) return;
      if (String(team.id) !== savedId || team.status !== "draft" ||
        team.creator_id !== useUserStore.getState().authUser?.id) {
        clearWizardDraft();
        return;
      }
      const step = Number(read("currentStep") ?? 1);
      setCurrentStep(Number.isInteger(step) && step >= 0 && step <= 3 ? step : 1);
      setTeamInfo({ teamName: team.name, teamDescription: team.description });
      const first = read("member1");
      const second = read("member2");
      if (savedId) setTeamId(Number(savedId));
      if (first) setMember1({ email: JSON.parse(first)?.email ?? "" });
      if (second) setMember2({ email: JSON.parse(second)?.email ?? "" });
    }
    restore().catch((error: any) => {
      if (!active) return;
      const status = error?.response?.status;
      if (status === 404 || error?.messages?.team?.not_found) {
        clearWizardDraft();
      } else {
        setRestoreError(true);
      }
    })
      .finally(() => { if (active) setRestoring(false); });
    return () => { active = false; };
  }, [setCurrentStep]);

  useEffect(() => {
    if (!restoring && teamId) {
      localStorage.setItem(getWizardStorageKey("currentStep"), currentStep.toString());
    }
  }, [currentStep, restoring, teamId]);

  const saveToLocalStorage = useCallback((key: string, data: unknown) => {
    localStorage.setItem(getWizardStorageKey(key), JSON.stringify(data));
  }, []);

  const handleCreateTeam = useCallback(async (values: TeamInfo) => {
    try {
      setIsSubmitting(true);

      const token = getAccessToken();
      if (!token) {
        toast.error("توکن یافت نشد. لطفا دوباره وارد شوید.");
        navigate("/login");
        return;
      }

      const teamPayload: CreateTeamPayload = {
        name: values.teamName,
        description: values.teamDescription,
      };

      const team = teamId
        ? await updateTeamService(String(teamId), teamPayload)
        : (await createTeamService(teamPayload)).data;
      if (team?.id) {
        saveToLocalStorage("teamId", team.id);
        saveToLocalStorage("teamInfo", values);
        setTeamId(team.id);
        toast.success("تیم با موفقیت ایجاد شد!");
        setCurrentStep(1);
      } else {
        throw new Error("خطا در ایجاد تیم");
      }
    } catch (error: any) {
      console.error("Error creating team:", error);

      if (error?.messages?.team?.user_already_has_team) {
        toast.error("شما قبلاً یک تیم دارید");
        navigate("/dashboard");
      } else if (error?.messages?.team?.name_already_exists) {
        toast.error("این نام تیم قبلاً انتخاب شده است");
      } else if (error?.response?.data?.messages?.team) {
        toast.error(
          Object.values(error.response.data.messages.team)[0] as string
        );
      } else {
        toast.error(error?.message || "خطا در ایجاد تیم");
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [navigate, saveToLocalStorage, setCurrentStep, teamId]);

  const handleMember1Submit = useCallback(({ email }: InviteRecipient) => {
    const member = { email: email.trim() };
    setMember1(member);
    saveToLocalStorage("member1", member);
    toast.success("ایمیل عضو دوم ذخیره شد!");
    setCurrentStep(2);
  }, [saveToLocalStorage, setCurrentStep]);

  const handleMember2Submit = useCallback(({ email }: InviteRecipient) => {
    const member = { email: email.trim() };
    setMember2(member);
    saveToLocalStorage("member2", member);
    toast.success("ایمیل عضو سوم ذخیره شد!");
    setCurrentStep(3);
  }, [saveToLocalStorage, setCurrentStep]);

  const handleFinalSubmit = useCallback(async () => {
    if (!teamId) {
      toast.error("تیم یافت نشد");
      return;
    }

    const members = [member1, member2].map(({ email }) => ({ email: email.trim() }));
    if (members.some(({ email }) => !email)) {
      toast.error("لطفاً ایمیل هر دو عضو را وارد کنید");
      return;
    }

    try {
      setIsSubmitting(true);

      const eligibility = await Promise.all(
        members.map(({ email }) => lookupInviteRecipientService(String(teamId), email))
      );
      if (eligibility.some(({ eligible }) => !eligible)) {
        toast.error("هر دو ایمیل باید متعلق به حساب‌های تأییدشده باشند");
        return;
      }

      await inviteUserService(teamId.toString(), { members });

      toast.success(
        "اعضا دعوت شدند. پس از تایید اعضا نسبت به نهایی کردن تیم اقدام کنید"
      );

      if (USE_MOCKS) {
        clearWizardDraft();
      } else {
        localStorage.removeItem(getWizardStorageKey("member1"));
        localStorage.removeItem(getWizardStorageKey("member2"));
        localStorage.removeItem(getWizardStorageKey("currentStep"));
      }

      setTimeout(() => {
        navigate("/dashboard");
      }, 2000);
    } catch (error: any) {
      console.error("❌ خطا در تشکیل تیم:", error);

      if (error.response?.status === 400) {
        const errorMessage =
          error.response?.data?.message || error.response?.data?.error;
        toast.error(errorMessage || "خطا در اطلاعات وارد شده");
      } else {
        toast.error(
          error?.message || "خطا در تشکیل تیم. لطفا دوباره تلاش کنید"
        );
      }
    } finally {
      setIsSubmitting(false);
    }
  }, [teamId, member1, member2, navigate]);

  const handleEditStep = useCallback((step: number) => {
    setCurrentStep(step);
  }, [setCurrentStep]);

  return {
    teamId,
    teamInfo,
    member1,
    member2,
    isSubmitting,
    restoring,
    restoreError,
    handleCreateTeam,
    handleMember1Submit,
    handleMember2Submit,
    handleFinalSubmit,
    handleEditStep,
    updateTeamInfo: setTeamInfo,
  };
};
