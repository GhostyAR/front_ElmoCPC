import { getData, postData } from "./services";
import { USE_MOCKS } from "./mock/flags";
import {
  verifyReceiptService as mockVerifyReceipt,
  fetchPendingReceiptsService as mockFetchPendingReceipts,
  fetchTeamsService as mockFetchTeams,
  approveTeamService as mockApproveTeam,
  rejectTeamService as mockRejectTeam,
  fetchUsersService as mockFetchUsers,
} from "./mock/mockAdmin";

export interface TeamMember {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
}

export interface Team {
  id: number;
  name: string;
  description: string;
  creator_id: number;
  status: "draft" | "submitted" | "waiting_for_payment" | "receipt_pending" | "accepted" | "rejected";
  members: TeamMember[];
  receipt_image_url?: string;
  createdAt?: string;
}

/* -----------------------------------------
   VERIFY RECEIPT - تایید/رد فیش پرداخت
----------------------------------------- */
export const verifyReceiptService = async (
  receiptId: number, // این receipt_id هست نه team_id
  approved: boolean,
  notes?: string
): Promise<void> => {
  if (USE_MOCKS) return mockVerifyReceipt(receiptId, approved, notes);
  return postData({
    endPoint: `/v1/admin/receipts/${receiptId}/verify`, // از receiptId استفاده میشه
    data: {
      approved,
      notes: notes || ""
    },
  });
};

// اضافه کردن تایپ برای Receipt
export type Receipt = {
  id: number;
  team_id: number;
  uploaded_by_id: number;
  uploaded_by_name: string;
  receipt_image_url: string;
  status: string;
  created_at: string;
};

// تابع جدید برای دریافت pending receipts
export const fetchPendingReceiptsService = async (): Promise<Receipt[]> => {
  if (USE_MOCKS) return mockFetchPendingReceipts();
  const accessToken = localStorage.getItem("access_token");
  if (!accessToken) {
    throw new Error("No access token found");
  }

  const response = await fetch("https://api.elmocpc.ir/v1/admin/receipts/pending", {
    method: "GET",
    headers: {
      "Authorization": `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch pending receipts: ${response.status}`);
  }

  const data = await response.json();
  return data.data; // بازگشت آرایه receipts از فیلد data
};


/* -----------------------------------------
   GET ALL TEAMS - دریافت لیست تیم‌ها
----------------------------------------- */
export const fetchTeamsService = async (): Promise<Team[]> => {
  if (USE_MOCKS) return mockFetchTeams();
  const response = await getData({ endPoint: "/v1/admin/teams" });
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.teams)) return response.teams;
  if (response?.data === null) return [];
  throw new Error("خطا در دریافت فهرست تیم‌ها");
};


/* -----------------------------------------
   APPROVE TEAM - تایید تیم
----------------------------------------- */
export const approveTeamService = async (teamId: number): Promise<void> => {
  if (USE_MOCKS) return mockApproveTeam(teamId);
  return postData({
    endPoint: `/v1/admin/teams/${teamId}/validate`,
    data: {},
  });
};

/* -----------------------------------------
   REJECT TEAM - رد تیم
----------------------------------------- */
export const rejectTeamService = async (teamId: number): Promise<void> => {
  if (USE_MOCKS) return mockRejectTeam(teamId);
  return postData({
    endPoint: `/v1/admin/teams/${teamId}/reject`,
    data: {},
  });
};

// services/adminServices.ts

// اضافه کردن تایپ User
export type User = {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  tshirt_size: string;
  university: string;
  student_number: string;
  national_code: string;
  email_verified: boolean;
  ip_address?: string; // اضافه کردن فیلد IP
  created_at: string;
  updated_at: string;
};

// اضافه کردن تابع fetchUsersService
export const fetchUsersService = async (): Promise<User[]> => {
  if (USE_MOCKS) return mockFetchUsers();
  const response = await getData({ endPoint: "/v1/admin/users" });
  if (Array.isArray(response)) return response;
  if (Array.isArray(response?.data)) return response.data;
  if (Array.isArray(response?.data?.users)) return response.data.users;
  if (response?.data?.users === null && response.data.total === 0) return [];
  throw new Error("خطا در دریافت فهرست کاربران");
};
