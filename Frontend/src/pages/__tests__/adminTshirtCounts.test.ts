import { describe, expect, it } from "vitest";
import { countPaidTshirts } from "../adminTshirtCounts";

describe("countPaidTshirts", () => {
  it("counts unique paid participants and flags sizes that cannot be ordered", () => {
    expect(countPaidTshirts([
      { id: 1, tshirt_size: "M" }, { id: 2, tshirt_size: " xs " }, { id: 3, tshirt_size: "" },
      { id: 4, tshirt_size: "other" }, { id: 5, tshirt_size: "L" }, { id: 6, tshirt_size: "XL" },
      { id: 7, tshirt_size: "S" }, { id: 8, tshirt_size: "XXL" },
    ], [
      { status: "accepted", members: [{ id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }] },
      { status: "accepted", members: [{ id: 1 }] },
      { status: "waiting_for_payment", members: [{ id: 5 }] },
      { status: "receipt_pending", members: [{ id: 6 }] },
      { status: "rejected", members: [{ id: 7 }] },
    ])).toEqual({ counts: { XS: 1, S: 0, M: 1, L: 0, XL: 0, XXL: 0 }, total: 2, missing: 2 });
  });
  it("returns zeroes for an empty dataset", () => {
    expect(countPaidTshirts([], [])).toEqual({ counts: { XS: 0, S: 0, M: 0, L: 0, XL: 0, XXL: 0 }, total: 0, missing: 0 });
  });
});
