# Email-Only Teammate Invitations Implementation Plan

**Goal:** Ask captains for one email address per teammate.

**Architecture:** Share the email field and validation across both invite forms. Keep the existing invitation endpoint and send an array of email-only recipients.

**Tech Stack:** React, Formik, Yup, TypeScript, Vitest.

**Spec:** The request in this chat to collect only the teammate’s email address.

## Global Constraints

- Preserve the Persian labels, RTL layout, and existing navigation.
- Keep email addresses left-to-right and associate inline errors with the field.
- Restore the email from saved wizard drafts with the previous object shape.

## Task 1. Simplify both invitation flows

- [x] Update `Frontend/src/pages/__tests__/inviteMember.test.tsx` to submit the standalone and wizard forms using their email inputs and verify the wizard’s exact recipient payload.
- [x] Run `npm test -- src/pages/__tests__/inviteMember.test.tsx` from `Frontend` and confirm the old fields and validation cause the new expectations to fail.
- [x] Share the labeled email field between `Frontend/src/pages/inviteMember.tsx` and `Frontend/src/components/TeamRegistration/Steps/MemberInfoStep.tsx`. Make the wizard review and draft state email-only in `FinalConfirmationStep.tsx` and `Frontend/src/hooks/TeamRegistration/useTeamRegistration.ts`. Use `{ members: [{ email }] }` in both flows and model that contract in `Frontend/src/types/teamTypes.ts`.
- [x] Update the mock service to build invite records from the email and any matching user profile. Keep the dashboard list readable for recipients with no name and update the standalone form reference markup.
- [x] Run `npm test`, `npm run build`, and `git diff --check`.

## Task 2. Support email-only invitations in the Go backend

- [x] Accept `{ members: [{ email }] }` on the existing endpoint and validate the full recipient batch before sending invitations.
- [x] Preserve the invitation through login or signup. Require an authenticated account with a matching verified email for new invitations and preserve the existing acceptance behavior for previously issued links.
- [x] Use transactional state changes for invitation acceptance, rejection and cancellation. Keep legacy account creation in the acceptance transaction.
- [x] Verify ownership before restoring a captain’s saved production wizard draft and keep the draft when verification fails temporarily.
- [x] Apply the reviewed patch to the sibling Go backend checkout.

## Task 3. Require a verified account before sending

- [x] Show the exact email lookup result inline in both invitation forms. Allow a captain to retry the same address after a failed check.
- [x] Require a registered account with a verified email when sending an invitation. The recipient can be signed out and can use any email provider.
- [x] Limit the lookup to the captain of the draft team and return only the eligibility result. Validate the whole invitation batch before creating tokens or sending email.
- [x] Cover stale lookup results and invalid invite batches. Apply the reviewed change to the sibling Go backend checkout.

Roll out the frontend and backend together so the form payload and invitation acceptance rules agree.
