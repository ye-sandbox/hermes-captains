import type { CaptainLook } from "./captains.logic";

/** Operational posture mirrored from hermes-agents profiles. */
export type AgentPosture = "RO" | "SBX" | "OPS";

export interface PostureMeta {
  readonly code: AgentPosture;
  readonly label: string;
  readonly description: string;
  readonly memoryTools: ReadonlyArray<string>;
  readonly badgeClass: string;
}

export const POSTURE_META: Readonly<Record<AgentPosture, PostureMeta>> = {
  RO: {
    code: "RO",
    label: "Read-only",
    description:
      "Advisory posture. Enforce with INFRA_AGENT_MODE=observer and read-only MCP scopes; prompt text alone is not a firewall.",
    memoryTools: ["memory_search", "memory_get"],
    badgeClass:
      "border-sky-500/35 bg-sky-500/12 text-sky-700 dark:border-sky-400/35 dark:text-sky-300",
  },
  SBX: {
    code: "SBX",
    label: "Sandboxed",
    description:
      "Runs mutations only inside an isolated Docker sandbox or git worktree under guardrails and tests.",
    memoryTools: ["memory_search", "memory_get", "memory_record", "memory_supersede"],
    badgeClass:
      "border-violet-500/35 bg-violet-500/12 text-violet-700 dark:border-violet-400/35 dark:text-violet-300",
  },
  OPS: {
    code: "OPS",
    label: "Mutating ops",
    description:
      "Plan, snapshot, and require explicit human confirmation before applying host, stack, or Proxmox changes.",
    memoryTools: ["memory_search", "memory_get", "memory_record", "memory_supersede"],
    badgeClass:
      "border-amber-500/40 bg-amber-500/14 text-amber-800 dark:border-amber-400/40 dark:text-amber-300",
  },
};

const POSTURE_PREFIX_RE = /^\[(RO|SBX|OPS)\]\s*/iu;

const KNOWN_HERMES_POSTURES: Readonly<Record<string, AgentPosture>> = {
  steward: "RO",
  "project-steward": "RO",
  obs: "RO",
  observability: "RO",
  sec: "RO",
  "sec-triage": "RO",
  review: "RO",
  "code-reviewer": "RO",
  research: "RO",
  "research-curator": "RO",
  hunter: "SBX",
  "exposure-hunter": "SBX",
  auto: "SBX",
  "automation-builder": "SBX",
  infra: "OPS",
  "infra-ops": "OPS",
};

/** Reads an explicit [RO]/[SBX]/[OPS] tag from `role`, or falls back to known Hermes names. */
export function detectPosture(role: string, name?: string): AgentPosture | null {
  const match = POSTURE_PREFIX_RE.exec(role.trim());
  if (match?.[1]) return match[1].toUpperCase() as AgentPosture;
  if (!name) return null;
  const key = name.trim().toLowerCase();
  return KNOWN_HERMES_POSTURES[key] ?? null;
}

/** Removes the leading [RO]/[SBX]/[OPS] tag for clean display beside the badge. */
export function stripPostureTag(role: string): string {
  return role.trim().replace(POSTURE_PREFIX_RE, "").trim();
}

/** Adds or replaces a posture tag while keeping the subtitle within `maxLength`. */
export function withPostureTag(role: string, posture: AgentPosture, maxLength = 32): string {
  const clean = stripPostureTag(role);
  const tag = `[${posture}]`;
  if (!clean) return tag;
  const available = Math.max(0, maxLength - tag.length - 1);
  return `${tag} ${clean.slice(0, available).trim()}`.trim();
}

export interface PrecheckSignal {
  readonly kind: "steward" | "escalation" | "victorialogs" | "sec-triage" | "silent";
  readonly label: string;
}

/** Detects messages emitted by hermes-agents zero-token pre-checks and handoff envelopes. */
export function detectPrecheckSignal(text: string | null | undefined): PrecheckSignal | null {
  if (!text) return null;
  const sample = text.trim();
  if (!sample) return null;
  if (/(?:^|[\s.,;:(])\[SILENT\](?:$|[\s.,;:)])/.test(sample)) {
    return { kind: "silent", label: "Silent gate" };
  }
  if (/\bDispatch Candidate:|"schema_version"\s*:|"task_envelope"\b/i.test(sample)) {
    return { kind: "steward", label: "TaskEnvelope" };
  }
  if (/\bEscalation Candidate:/i.test(sample)) {
    return { kind: "escalation", label: "Escalation" };
  }
  if (/\bvictorialogs_hourly_check\b|\bVictoriaLogs\b.*\b(spike|alert|error)/i.test(sample)) {
    return { kind: "victorialogs", label: "VictoriaLogs" };
  }
  if (/\binfra-agent-check\b|\bsec_triage_check\b|\bissues_detected\b/i.test(sample)) {
    return { kind: "sec-triage", label: "Drift check" };
  }
  return null;
}

/** Default section appearance suggestions for Hermes domains. */
export const HERMES_SECTION_LOOKS: Readonly<Record<string, CaptainLook>> = {
  Ops: { name: "wrench", color: "orange" },
  Security: { name: "shield", color: "amber" },
  Engineering: { name: "code", color: "violet" },
};
