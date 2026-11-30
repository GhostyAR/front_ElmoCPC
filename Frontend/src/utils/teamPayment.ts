export const TEAM_REGISTRATION_FEE = 1_200_000;
export const MEMBER_CLOTHING_FEE = 600_000;

type ClothingMember = { tshirt_size?: string | null };

export function getTeamPayment(members: ClothingMember[] = [], wantsClothing?: boolean) {
  const clothingCount = wantsClothing === false ? 0
    : wantsClothing === true ? members.filter((member) => Boolean(member.tshirt_size)).length
    : members.length;
  return {
    registrationFee: TEAM_REGISTRATION_FEE,
    clothingCount,
    clothingFee: clothingCount * MEMBER_CLOTHING_FEE,
    total: TEAM_REGISTRATION_FEE + clothingCount * MEMBER_CLOTHING_FEE,
  };
}

export type TeamPayment = ReturnType<typeof getTeamPayment>;
