# Hermes Captains

Fork of [SoulSniper-V2/captains](https://github.com/SoulSniper-V2/captains) adapted for **T3 Code v0.1.18** and aligned with the multi-agent operational model from `hermes-agents`.

It adds permanent captains with pixel faces, sections, routines, and drag-and-drop handoffs on top of T3 Code Desktop via **View → Use Custom Frontend…** — without forking T3 Code itself.

> **Unofficial.** Based on Captains by [@be_arsh](https://x.com/be_arsh). Not affiliated with or endorsed by T3 Tools, Inc.

## What this fork adds over upstream Captains

- **T3 Code `v0.1.18` support:** Includes [`src/patches/0.1.18.patch`](src/patches/0.1.18.patch) rebased past the `v0.1.18` sidebar changes and migrates `src/captains/` from the removed `@t3tools/contracts` barrel (`#64051`) to direct submodule imports.
- **8 Hermes-aligned starter profiles (`src/captains/starters.ts`):**
  | Starter | Profile | Posture | Section | Default routine |
  | --- | --- | --- | --- | --- |
  | `steward` | `project-steward` | `RO` | Top (tile) | Weekdays 09:00 (`gateScript`: `github_steward_check.py`) |
  | `infra` | `infra-ops` | `OPS` | `Ops` | `null` (on-demand, plan → confirm → apply) |
  | `obs` | `observability` | `RO` | `Ops` | Hourly (`gateScript`: `victorialogs_hourly_check.py`) |
  | `sec` | `sec-triage` | `RO` | `Security` | Every 6 h (`gateScript`: `sec_triage_check.py`) |
  | `hunter` | `exposure-hunter` | `SBX` | `Security` | `null` (isolated Docker sandbox) |
  | `review` | `code-reviewer` | `RO` | `Engineering` | `null` (on-demand PR/secret audit) |
  | `auto` | `automation-builder` | `SBX` | `Engineering` | `null` (worktree/Docker + unit tests) |
  | `research` | `research-curator` | `RO` | `Engineering` | `null` (ADRs & synthesis) |
- **Native `gateScript` & `webhook` routines (`RoutineFields.tsx`, `routines.ts`):** Create zero-token gated timed routines (only wakes the captain on exit `0`) or HTTP webhook triggers directly from the captain dialog, with `Gate` / `Webhook` badges and one-click webhook URL copy in `RoutinesDialog`. Default Hermes gates resolve `${HERMES_SCRIPTS_DIR:-$HOME/hermes-infra/deploy/scripts}/<script>.py` and convert `{"wakeAgent": true|false}` JSON output into exit codes `0`/`1`.
- **Posture badges (`RO` / `SBX` / `OPS`):** Encoded cleanly in `ThreadGroup.name` (`name: [RO] Subtitle @ Section`) so they sync across T3 Code clients without modifying the backend schema, rendered on starter buttons, sidebar rows, tiles, and hover cards.
- **Pre-check signal detection (`src/captains/hermes.ts`):** Hover cards highlight when the latest turn came from a `TaskEnvelope` / `Dispatch Candidate:`, `Escalation Candidate:`, VictoriaLogs check, drift check (`infra-agent-check`), or `[SILENT]` gate.
- **Dual-layer memory guidance (`captainBrief`):** Directs captains to use `vaultx-memory` MCP (`memory_search`/`memory_get` for `RO`; plus `memory_record`/`memory_supersede` for `SBX`/`OPS`, tagged `source: "t3code:<name>"`) for shared long-term memory, keeping `CAPTAIN.md` strictly for live queue/thread state.
- **Drift & leak checker:** [`scripts/sync_hermes_profiles.py`](scripts/sync_hermes_profiles.py) verifies starter posture alignment against `hermes-agents` and rejects leaked tokens or RFC1918 addresses before publishing.

## Security boundary reminder

A captain's `job` text and `RO` / `SBX` / `OPS` badge are **policy and visibility**, not an enforcement firewall. Real isolation stays in the backend:

- Read-only `infra-agent-mcp` scope (`INFRA_AGENT_MODE=observer`)
- Isolated Docker sandboxes for `exposure-hunter` and `automation-builder`
- `pre_tool_call` guardrails (`infra-guardrails`, `git-guardrails`, `exposure-guardrails`, `secret-redactor`, `audit-log`)
- Zero-token pre-check scripts waking captains only on actionable changes (instead of unconditional LLM polling)
- Explicit T3 Code approvals for mutating actions

Also remember: a custom frontend runs with your desktop app's permissions. Inspect [`src/`](src) before trusting a build.

## Install & build

Desktop T3 Code only (**View → Use Custom Frontend…** does not run on headless `t3 serve`). See [`docs/custom-frontends.md`](docs/custom-frontends.md) (based on [t3.codes/docs/custom-frontends](https://t3.codes/docs/custom-frontends)) for both `dist/` builds and live-reload (`vp run dev:web`) setup, remote Tailscale/SSH usage, security notes, and recovery steps.

```sh
./install.sh 0.1.18
```

Then in T3 Code Desktop (on Windows/Linux, press **Alt** to show the native menu bar):
1. Open **View → Use Custom Frontend…** (PT-BR: **Exibir → Usar interface personalizada…**)
2. Select `~/t3code-captains/dist` (or a local copy of `dist/` when building on a remote Linux host)
3. Choose **Trust and Use**

Optional Moonlight theme: copy [`theme/moonlight.json`](theme/moonlight.json) and [`theme/moonlight.png`](theme/moonlight.png) once into `~/.t3/userdata/themes/` (Windows: `%USERPROFILE%\.t3\userdata\themes\`).

To revert at any time: **View → Restore Bundled Frontend** (PT-BR: **Exibir → Restaurar interface integrada**).

## Verify Hermes profile alignment

```sh
python3 scripts/sync_hermes_profiles.py --repo ../hermes-agents --check
# or via GitHub API:
python3 scripts/sync_hermes_profiles.py --from-gh ye-sandbox/hermes-agents --check
```

## License

MIT. See [LICENSE](LICENSE). Built on SoulSniper-V2/captains (© 2026 SoulSniper-V2) and T3 Code (© 2026 T3 Tools Inc.).
