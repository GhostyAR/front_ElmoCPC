// src/services/teamService.ts
// src/services/teamService.ts
import type {
  CreateTeamPayload,
  CreateTeamSuccessResponse,
  Team,
  UpdateTeamPayload,
  TeamInvite,
  TeamStatus,
  // AcceptRejectInvitePayload,
  InviteUserPayload,
  InviteEligibilityResponse,
} from "@/types/teamTypes";

import { isAxiosError } from "axios";
import { getData, postData, putData, deleteData, postImageData } from "./services";
import { USE_MOCKS } from "./mock/flags";
import type { AuthUserWithTokens } from "@/types/authTypes";
import * as mockTeam from "./mock/mockTeam";

// تایپ برای تیم در داشبورد
export type DashboardTeam = {
  id: string;
  name: string;
  description: string;
  status: string;
  wants_clothing?: boolean;
  creator_id: number;
  receipt_image_url?: string;
  members: {
    id: string;
    userId?: number;
    name: string;
    familyName: string;
    email: string;
    phone: string;
    role: string;
    tshirt_size?: string | null;
  }[];
} | null;

// تابع برای ترجمه status به فارسی
export const translateTeamStatus = (status: string): string => {
  const statusMap: { [key: string]: string } = {
    'draft': 'پیش‌نویس',
    'submitted': 'ثبت شده',
    'waiting_for_payment': 'در انتظار پرداخت',
    'receipt_pending': 'در انتظار تایید فیش',
    'accepted': 'تایید شده',
    'rejected': 'رد شده'
  };
  return Object.hasOwn(statusMap, status) ? statusMap[status] : status;
};

export type TeamStatusPill =
  | "is-draft"
  | "is-submitted"
  | "is-waiting"
  | "is-receipt"
  | "is-accepted"
  | "is-rejected";

// تابع برای دریافت کلاس طراحی وضعیت
export const getStatusPillClass = (status: string): TeamStatusPill => {
  const pillMap: { [key: string]: TeamStatusPill } = {
    draft: "is-draft",
    submitted: "is-submitted",
    waiting_for_payment: "is-waiting",
    receipt_pending: "is-receipt",
    accepted: "is-accepted",
    rejected: "is-rejected",
  };
  return Object.hasOwn(pillMap, status) ? pillMap[status] : "is-draft";
};

// تابع برای دریافت وضعیت ثبت‌نام کاربر
export const getUserRegistrationStatus = (
  teamData: DashboardTeam | null
): { text: string; color: TeamStatusPill } => {
  if (!teamData) {
    return { text: "ثبت‌نام نشده", color: "is-rejected" };
  }

  const statusMap: { [key: string]: { text: string; color: TeamStatusPill } } = {
    draft: { text: "پیش‌نویس", color: "is-draft" },
    submitted: { text: "ثبت شده", color: "is-submitted" },
    waiting_for_payment: { text: "در انتظار پرداخت", color: "is-waiting" },
    receipt_pending: { text: "در انتظار تایید", color: "is-receipt" },
    accepted: { text: "تایید شده", color: "is-accepted" },
    rejected: { text: "رد شده", color: "is-rejected" },
  };

  return Object.hasOwn(statusMap, teamData.status)
    ? statusMap[teamData.status]
    : { text: "نامشخص", color: "is-draft" };
};

/* -----------------------------------------
   GET TEAM FOR DASHBOARD
   دریافت اطلاعات تیم برای نمایش در داشبورد
----------------------------------------- */
export const getTeamForDashboardService = async (): Promise<DashboardTeam> => {
  if (USE_MOCKS) return mockTeam.getTeamForDashboardService();

  try {
    const response = await getData({
      endPoint: "/v1/user/teams",
    });
    
    const team = response.data;
    if (!team) return null;

    return {
      id: String(team.id),
      name: team.name,
      description: team.description,
      status: team.status,
      creator_id: team.creator_id,
      receipt_image_url: team.receipt_image_url,
      wants_clothing: typeof team.wants_clothing === "boolean" ? team.wants_clothing : undefined,
      members: team.members?.map((member: any) => ({
        id: String(member.id),
        userId: member.userId,
        name: member.first_name,
        familyName: member.last_name,
        email: member.email,
        phone: member.phone,
        role: String(member.userId ?? member.id) === String(team.creator_id) ? "کاپیتان" : "عضو",
        tshirt_size: member.tshirt_size,
      })) ?? [],
    };
  } catch (error) {
    // اگر تیمی وجود نداشت، null برمی‌گردانیم
    if ((error as any).response?.status === 404) {
      return null;
    }
    throw error;
  }
};

// ... بقیه سرویس‌ها بدون تغییر

/* -----------------------------------------
   CREATE TEAM
----------------------------------------- */
export const createTeamService = async (
  payload: CreateTeamPayload
): Promise<CreateTeamSuccessResponse> => {
  if (USE_MOCKS) return mockTeam.createTeamService(payload);
  return postData({
    endPoint: "/v1/user/teams",
    data: payload,
  });
};

/* -----------------------------------------
   GET TEAM
----------------------------------------- */
export const getTeamService = async (): Promise<Team> => {
  if (USE_MOCKS) return mockTeam.getTeamService();
  const response = await getData({
    endPoint: "/v1/user/teams",
  });
  return response?.data ?? response;
};

/* -----------------------------------------
   UPDATE TEAM
----------------------------------------- */
export const updateTeamService = async (
  teamId: string,
  payload: UpdateTeamPayload
): Promise<Team> => {
  if (USE_MOCKS) return mockTeam.updateTeamService(teamId, payload);
  const response = await putData({
    endPoint: `/v1/user/teams/${teamId}`,
    data: payload,
  });
  return response?.data ?? response;
};

/* -----------------------------------------
   DELETE TEAM
----------------------------------------- */
export const deleteTeamService = async (teamId: string): Promise<void> => {
  if (USE_MOCKS) return mockTeam.deleteTeamService(teamId);
  return deleteData({
    endPoint: `/v1/user/teams/${teamId}`,
  });
};

/* -----------------------------------------
   INVITE USER
----------------------------------------- */
export const inviteUserService = async (
  teamId: string,
  payload: InviteUserPayload
): Promise<void> => {
  if (USE_MOCKS) return mockTeam.inviteUserService(teamId, payload);
  return postData({
    endPoint: `/v1/user/teams/${teamId}/invitations`,
    data: payload,
  });
};

/** Check one exact email without returning profile data. */
export const lookupInviteRecipientService = async (
  teamId: string,
  email: string
): Promise<InviteEligibilityResponse> => {
  const normalizedEmail = email.trim();
  if (USE_MOCKS) return mockTeam.lookupInviteRecipientService(teamId, normalizedEmail);
  const alreadyInTeam = { eligible: false, reason: "already_in_team" } as const;
  const response = await postData({
    endPoint: `/v1/user/teams/${teamId}/invitations/check-recipient`,
    data: { email: normalizedEmail },
  }).catch((error: unknown) => {
    if (isAxiosError(error) && error.response?.data?.messages?.email?.already_in_team !== undefined) {
      return alreadyInTeam;
    }
    throw error;
  });
  const data = response?.data ?? response;
  const reason = data?.reason ?? data?.code;
  if (reason === "already_in_team" || reason === "already_invited") {
    return { eligible: false, reason };
  }

  // Older lookup responses only report whether the email is verified.
  const eligible = data?.eligible === true;
  const [team, invites] = await Promise.all([
    getTeamService().catch(() => null),
    eligible ? getInvitesService(teamId).catch(() => null) : null,
  ]);
  const address = normalizedEmail.toLowerCase();
  if (team && String(team.id) === teamId && team.members?.some(
    (member) => member.email?.trim().toLowerCase() === address
  )) {
    return alreadyInTeam;
  }
  if (invites?.data.some((invite) => invite.email?.trim().toLowerCase() === address)) {
    return { eligible: false, reason: "already_invited" };
  }
  return { eligible };
};

/* -----------------------------------------
   GET INVITES
----------------------------------------- */
// در فایل teamService.ts
// در فایل teamService.ts
interface InvitesResponse {
  status: number;
  message: string;
  data: TeamInvite[];
}

export const getInvitesService = async (teamId: string): Promise<InvitesResponse> => {
  if (USE_MOCKS) return mockTeam.getInvitesService(teamId);
  const response: Omit<InvitesResponse, "data"> & { data: TeamInvite[] | null } = await getData({
    endPoint: `/v1/user/teams/${teamId}/invitations/pending`,
  });
  return { ...response, data: response.data ?? [] };
};
/* -----------------------------------------
   CANCEL INVITE
----------------------------------------- */
export const cancelInviteService = async (invitetoken: string, inviteTeamid: string): Promise<void> => {
  if (USE_MOCKS) return mockTeam.cancelInviteService(invitetoken, inviteTeamid);
  return deleteData({
    endPoint: `/v1/user/teams/${inviteTeamid}/invitations/${invitetoken}`,
  });
};

/* -----------------------------------------
   REMOVE MEMBER
----------------------------------------- */
export const removeMemberService = async (
  teamId: string,
  memberId: string
): Promise<void> => {
  if (USE_MOCKS) return mockTeam.removeMemberService(teamId, memberId);
  return deleteData({
    endPoint: `/v1/user/teams/${teamId}/members/${memberId}`,
  });
};

/* -----------------------------------------
   ACCEPT INVITE
----------------------------------------- */
export const acceptInviteService = async (
  token: string
): Promise<{ data?: AuthUserWithTokens } | void> => {
  if (USE_MOCKS) return mockTeam.acceptInviteService(token);
  return postData({
    endPoint: `/v1/invitations/accept-team`,
    data: { token }, // 👈 این مهمه
  });
};

/* -----------------------------------------
   REJECT INVITE
----------------------------------------- */
export const rejectInviteService = async (token: string): Promise<void> => {
  if (USE_MOCKS) return mockTeam.rejectInviteService(token);
  return postData({
    endPoint: `/v1/invitations/reject-team`,
    data: { token }, // 👈 حتماً آبجکت باشه
  });
};


/* -----------------------------------------
   LEAVE TEAM
----------------------------------------- */
export const leaveTeamService = async (teamId: string): Promise<void> => {
  if (USE_MOCKS) return mockTeam.leaveTeamService(teamId);
  return postData({
    endPoint: `/v1/user/teams/${teamId}/leave`,
    data: {},
  });
};

/* -----------------------------------------
   SUBMIT TEAM
----------------------------------------- */
export const submitTeamService = async (teamId: string): Promise<void> => {
  if (USE_MOCKS) return mockTeam.submitTeamService(teamId);
  return postData({
    endPoint: `/v1/user/teams/${teamId}/submit`,
    data: {},
  });
};

/* -----------------------------------------
   UPLOAD RECEIPT
----------------------------------------- */
export const uploadReceiptService = async (
  teamId: string,
  formData: FormData
): Promise<void> => {
  if (USE_MOCKS) return mockTeam.uploadReceiptService(teamId, formData);
  return postImageData({
    endPoint: `/v1/user/teams/${teamId}/upload-receipt`,
    data: formData,
  });
};

/* -----------------------------------------
   GET ALL TEAM STATUSES
----------------------------------------- */
export const getAllTeamStatusesService = async (): Promise<TeamStatus[]> => {
  if (USE_MOCKS) return mockTeam.getAllTeamStatusesService();
  return getData({
    endPoint: "/v1/user/teams/statuses",
  });
};
