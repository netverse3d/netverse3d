# Task: issue-218-alley-crossing

## Target

- Workspace: netverse3d
- Item: GitHub issue #218
- Desired outcome: Add the alley cross road, lowered sidewalk, corner kerb, sample assembly, and visual and gate evidence.

## Scope

- Repo: netverse3d -> repos/netverse3d.md
- Base: staging
- Follow-on order: #217 after #218 merges, #219 after the parts-street LFS lock is released, #244 after #241 merges, #234 after visual lab review.

## Progress

- Status: ready for PR
- Done: Added road_d, sidewalk_b, kerb_a, cross contract/runtime, sample assembly, tests, recipes, wiki, and four lab screenshots. Generated and exported with Blender 5.2.3. Local assets:check and final pnpm verify passed (26/26 tasks); the first full run had a transient Chrome EBUSY in a web-3d smoke test, and the isolated web-3d test plus second full run passed.
- Next: Commit and push, open a draft PR to staging, then await lead visual review under ADR-0044.
- Blocked on: PR cannot merge until baodhg comments visual approval. The night preset screenshot is very dark because this sample assembly has no lamp.
