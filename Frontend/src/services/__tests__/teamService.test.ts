import { beforeEach, describe, expect, it, vi } from "vitest";
import { getData, postData } from "../services";
import { lookupInviteRecipientService } from "../teamService";

vi.mock("../mock/flags", () => ({ USE_MOCKS: false }));
vi.mock("../services", () => ({ getData: vi.fn(), postData: vi.fn() }));

describe("invite recipient verification", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it.each(["already_in_team", "already_invited"] as const)(
    "uses backend conflict %s without requesting team or invitation lists",
    async (reason) => {
      vi.mocked(postData).mockResolvedValue({ data: { eligible: false, reason } });
      await expect(lookupInviteRecipientService("7", "member@example.test"))
        .resolves.toEqual({ eligible: false, reason });
      expect(getData).not.toHaveBeenCalled();
    },
  );

  it("recognizes an existing teammate when the backend returns only account eligibility", async () => {
    vi.mocked(postData).mockResolvedValue({ data: { eligible: true } });
    vi.mocked(getData).mockResolvedValue({
      data: { id: 7, members: [{ email: "member@example.test" }] },
    });

    await expect(lookupInviteRecipientService("7", "MEMBER@example.test"))
      .resolves.toEqual({ eligible: false, reason: "already_in_team" });
  });

  it.each([true, false])("preserves backend eligibility %s if the roster is unavailable", async (eligible) => {
    vi.mocked(postData).mockResolvedValue({ data: { eligible } });
    vi.mocked(getData).mockRejectedValue(new Error("Roster unavailable"));

    await expect(lookupInviteRecipientService("7", "member@example.test"))
      .resolves.toEqual({ eligible });
  });

  it("uses the current team's pending invitations to detect a duplicate", async () => {
    vi.mocked(postData).mockResolvedValue({ data: { eligible: true } });
    vi.mocked(getData).mockImplementation(async ({ endPoint }) => ({
      data: endPoint.endsWith("/invitations/pending")
        ? [{ email: "member@example.test" }]
        : { id: 7, members: [] },
    }));

    await expect(lookupInviteRecipientService("7", "MEMBER@example.test"))
      .resolves.toEqual({ eligible: false, reason: "already_invited" });
    expect(getData).toHaveBeenCalledWith({ endPoint: "/v1/user/teams/7/invitations/pending" });
  });
});
