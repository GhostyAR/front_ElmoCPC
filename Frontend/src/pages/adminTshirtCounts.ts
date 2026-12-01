import type { Team, User } from "@/services/adminServices";

export const tshirtSizes = ["XS", "S", "M", "L", "XL", "XXL"] as const;

export function countPaidTshirts(
  users: ReadonlyArray<Pick<User, "id" | "tshirt_size">>,
  teams: ReadonlyArray<{
    status: Team["status"];
    members: ReadonlyArray<Pick<Team["members"][number], "id">>;
  }>,
) {
  const paidMemberIds = new Set(
    teams
      .filter(team => team.status === "accepted")
      .flatMap(team => team.members.map(member => member.id)),
  );
  const counts = { XS: 0, S: 0, M: 0, L: 0, XL: 0, XXL: 0 };
  let total = 0;
  let missing = 0;
  for (const user of users) {
    if (!paidMemberIds.delete(user.id)) continue;
    const savedSize = user.tshirt_size?.trim().toUpperCase();
    const size = tshirtSizes.find(option => option === savedSize);
    if (size === undefined) {
      missing++;
    } else {
      counts[size]++;
      total++;
    }
  }
  return { counts, total, missing: missing + paidMemberIds.size };
}
