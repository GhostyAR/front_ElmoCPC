import { describe, expect, it, vi } from "vitest";
import { getData } from "../services";
import { getInvitesService } from "../teamService";

vi.mock("../services", () => ({ getData: vi.fn() }));
vi.mock("../mock/flags", () => ({ USE_MOCKS: false }));

describe("getInvitesService", () => {
  it("normalizes a null pending-invites payload to an empty list", async () => {
    vi.mocked(getData).mockResolvedValue({ status: 200, message: "ok", data: null });

    await expect(getInvitesService("7")).resolves.toEqual({
      status: 200,
      message: "ok",
      data: [],
    });
  });
});
