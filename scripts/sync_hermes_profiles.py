#!/usr/bin/env python3
"""Validate or inspect alignment between ye-sandbox/hermes-agents profiles and src/captains/starters.ts.

Read-only by default: never mutates hermes-agents and refuses to pass through
likely secrets or private RFC1918 host addresses into the public captains fork.

Usage:
  python3 scripts/sync_hermes_profiles.py --repo ../hermes-agents --check
  python3 scripts/sync_hermes_profiles.py --from-gh ye-sandbox/hermes-agents --check
"""

from __future__ import annotations

import argparse
import json
import pathlib
import re
import subprocess
import sys

STARTERS_PATH = pathlib.Path(__file__).resolve().parent.parent / "src" / "captains" / "starters.ts"
EXPECTED_PROFILES = {
    "project-steward": "RO",
    "infra-ops": "OPS",
    "observability": "RO",
    "sec-triage": "RO",
    "exposure-hunter": "SBX",
    "code-reviewer": "RO",
    "automation-builder": "SBX",
    "research-curator": "RO",
}

SECRET_OR_PRIVATE_PATTERNS = (
    re.compile(r"github_pat_[A-Za-z0-9_]+"),
    re.compile(r"gh[pousr]_[A-Za-z0-9]+"),
    re.compile(r"sk-[A-Za-z0-9]{16,}"),
    re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    re.compile(r"\b(?:10\.\d{1,3}|192\.168\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01]))\.\d{1,3}\b"),
)


def derive_posture(profile: str, config_text: str) -> str:
    has_terminal = bool(re.search(r"^\s*-\s*terminal\s*$", config_text, re.M))
    if not has_terminal:
        return "RO"
    if profile == "infra-ops":
        return "OPS"
    return "SBX"


def load_profile_configs_local(repo: pathlib.Path) -> dict[str, str]:
    out: dict[str, str] = {}
    profiles_dir = repo / "profiles"
    if not profiles_dir.is_dir():
        raise FileNotFoundError(f"profiles directory not found: {profiles_dir}")
    for child in sorted(profiles_dir.iterdir()):
        cfg = child / "config.yaml"
        if cfg.is_file():
            out[child.name] = cfg.read_text(encoding="utf-8")
    return out


def load_profile_configs_gh(slug: str) -> dict[str, str]:
    out: dict[str, str] = {}
    raw = subprocess.check_output(
        ["gh", "api", f"repos/{slug}/contents/profiles", "--jq", ".[].name"],
        text=True,
    )
    for name in (line.strip() for line in raw.splitlines() if line.strip()):
        cfg = subprocess.check_output(
            ["gh", "api", f"repos/{slug}/contents/profiles/{name}/config.yaml", "-H", "Accept: application/vnd.github.raw"],
            text=True,
        )
        out[name] = cfg
    return out


def scan_starters_for_leaks(text: str) -> list[str]:
    hits: list[str] = []
    for pat in SECRET_OR_PRIVATE_PATTERNS:
        for match in pat.finditer(text):
            hits.append(f"{pat.pattern}: {match.group(0)[:24]}...")
    return hits


def parse_starters_summary(text: str) -> dict[str, str]:
    entries: dict[str, str] = {}
    for match in re.finditer(r'sourceProfile:\s*"([^"]+)"', text):
        profile = match.group(1)
        window = text[max(0, match.start() - 260) : match.start()]
        posture_match = re.findall(r'posture:\s*"(RO|SBX|OPS)"', window)
        entries[profile] = posture_match[-1] if posture_match else "UNKNOWN"
    return entries


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    src = parser.add_mutually_exclusive_group(required=False)
    src.add_argument("--repo", type=pathlib.Path, help="Local path to hermes-agents checkout")
    src.add_argument("--from-gh", metavar="OWNER/REPO", help="Fetch profile configs via gh api")
    parser.add_argument("--check", action="store_true", help="Exit non-zero on drift or leak")
    parser.add_argument("--json", action="store_true", help="Print JSON summary")
    args = parser.parse_args()

    starters_text = STARTERS_PATH.read_text(encoding="utf-8")
    leaks = scan_starters_for_leaks(starters_text)
    starters = parse_starters_summary(starters_text)

    remote_postures: dict[str, str] = {}
    if args.repo:
        for name, cfg in load_profile_configs_local(args.repo).items():
            remote_postures[name] = derive_posture(name, cfg)
    elif args.from_gh:
        for name, cfg in load_profile_configs_gh(args.from_gh).items():
            remote_postures[name] = derive_posture(name, cfg)
    else:
        remote_postures = dict(EXPECTED_PROFILES)

    drift: list[str] = []
    for name, expected in sorted(remote_postures.items()):
        actual = starters.get(name)
        if actual is None:
            drift.append(f"missing starter for profile '{name}' (expected {expected})")
        elif actual != expected:
            drift.append(f"posture mismatch for '{name}': starters={actual}, profile={expected}")
    for name in sorted(set(starters) - set(remote_postures)):
        drift.append(f"extra starter profile '{name}' not found in source")

    result = {"ok": not leaks and not drift, "starters": starters, "drift": drift, "leaks": leaks}
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(f"Checked {len(starters)} starters against {len(remote_postures)} profiles.")
        if leaks:
            print("LEAKS FOUND:")
            for item in leaks:
                print(f"  - {item}")
        if drift:
            print("DRIFT FOUND:")
            for item in drift:
                print(f"  - {item}")
        if not leaks and not drift:
            print("OK: zero leaks, zero posture drift.")

    return 1 if (args.check and (leaks or drift)) else 0


if __name__ == "__main__":
    sys.exit(main())
