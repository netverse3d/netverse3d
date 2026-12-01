# Task: issue-234-shadows

## Target

- Workspace: netverse3d
- Item: GitHub issue #234
- Desired outcome: Compare shadow techniques with real device measurements, document a proposal, obtain lead decision, then implement the selected technique.

## Scope

- Repos: netverse3d -> repos/netverse3d.md
- Branch: feat/234-shadow-analysis from origin/staging
- Requirement: REQ-004; decision: ADR-0019

## Progress

- Status: draft PR #491 open
- Done: Compared five techniques in docs/wiki/engineering/shadows.md. Measured the existing one-light shadow-map toggle on SwiftShader and AMD Radeon D3D11, captured six comparison images, and added a Safari-facing 10-second FPS/median/p95 readout. Issue metadata synced to one area label, High priority, High effort; needs-triage removed. No Android device was attached on 2026-12-01. The user has an iPhone.
- Next: Obtain an iPhone measurement and Bảo's decision before runtime implementation; verify CI again after the state-only handoff commit.
- Blocked on: iPhone Safari measurement requires user participation; runtime technique requires Bảo's decision per issue #234.
- Issue dates: Start 2026-12-01; Target 2026-12-07 is a provisional PR merge estimate, subject to iPhone measurement and lead decision.
- PR: https://github.com/netverse3d/netverse3d/pull/491 (draft to staging, opened 2026-12-01).
- Project status: In Review, read back on 2026-12-01.
- CI: all checks passed at e1cc215 on 2026-12-01, including trace, game-assets, web-3d, docs, and verify.
