import { describe, expect, it } from "vitest";
import { getTeamPayment } from "./teamPayment";

describe("team payment", () => {
  it("charges registration and each explicitly sized clothing member", () => {
    expect(getTeamPayment([{ tshirt_size: "M" }, { tshirt_size: null }], true)).toEqual({ registrationFee: 1200000, clothingCount: 1, clothingFee: 600000, total: 1800000 });
  });
  it("does not charge for clothing when the team opted out", () => {
    expect(getTeamPayment([{ tshirt_size: "L" }], false).total).toBe(1200000);
  });
  it("falls back to charging all members when clothing metadata is absent", () => {
    expect(getTeamPayment([{}, {}, {}]).total).toBe(3000000);
  });
});
