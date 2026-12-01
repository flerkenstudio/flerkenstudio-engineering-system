#!/usr/bin/env python3
"""Check FAES verification-ledger TSV fingerprints and evidence metadata.

This utility validates traceability metadata only. It does not execute tests,
prove program correctness, or decide whether evidence is trustworthy.
"""
from __future__ import annotations

import argparse
import csv
import hashlib
import sys
from pathlib import Path

REQUIRED = {
    "id", "property", "files", "sha256", "verification_level",
    "status", "evidence", "mutation_tested", "waiver_reason",
}
VALID_LEVELS = {"exhaustive", "bounded", "sampled", "example-based", "manual", "waived"}
VALID_STATUSES = {"verified", "bounded", "sampled", "not-verified", "stale", "waived"}
TRUTHY = {"true", "yes", "1"}

def fingerprint(root: Path, files: list[str]) -> str:
    digest = hashlib.sha256()
    for relative in sorted(files):
        path = (root / relative).resolve()
        try:
            path.relative_to(root.resolve())
        except ValueError:
            raise ValueError(f"path escapes repository root: {relative}")
        if not path.is_file():
            raise FileNotFoundError(f"source file not found: {relative}")
        digest.update(relative.replace("\\\\", "/").encode("utf-8"))
        digest.update(b"\0")
        with path.open("rb") as handle:
            for chunk in iter(lambda: handle.read(1024 * 1024), b""):
                digest.update(chunk)
        digest.update(b"\0")
    return digest.hexdigest()

def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--ledger", required=True, type=Path, help="Path to verification-ledger.tsv")
    parser.add_argument("--root", default=Path.cwd(), type=Path, help="Repository root (default: current directory)")
    args = parser.parse_args()
    ledger = args.ledger.resolve()
    root = args.root.resolve()
    errors = 0
    checked = 0
    try:
        with ledger.open("r", encoding="utf-8", newline="") as handle:
            reader = csv.DictReader(handle, delimiter="\t")
            if not reader.fieldnames or not REQUIRED.issubset(set(reader.fieldnames)):
                missing = sorted(REQUIRED - set(reader.fieldnames or []))
                print("ERROR: ledger is missing columns: " + ", ".join(missing))
                return 2
            for line, row in enumerate(reader, start=2):
                if not any((value or "").strip() for value in row.values()):
                    continue
                checked += 1
                label = (row.get("id") or f"line-{line}").strip()
                files = [item.strip() for item in (row.get("files") or "").split(";") if item.strip()]
                level = (row.get("verification_level") or "").strip()
                status = (row.get("status") or "").strip()
                mutation = (row.get("mutation_tested") or "").strip().lower()
                evidence = (row.get("evidence") or "").strip()
                expected = (row.get("sha256") or "").strip().lower()
                if not files:
                    print(f"ERROR {label}: no source files listed"); errors += 1; continue
                if level not in VALID_LEVELS:
                    print(f"ERROR {label}: invalid verification_level '{level}'"); errors += 1
                if status not in VALID_STATUSES:
                    print(f"ERROR {label}: invalid status '{status}'"); errors += 1
                if status == "verified":
                    if level != "exhaustive":
                        print(f"ERROR {label}: status=verified requires verification_level=exhaustive"); errors += 1
                    if mutation not in TRUTHY:
                        print(f"ERROR {label}: status=verified requires mutation_tested=true"); errors += 1
                    if not evidence:
                        print(f"ERROR {label}: status=verified requires evidence"); errors += 1
                if status == "waived" and not (row.get("waiver_reason") or "").strip():
                    print(f"ERROR {label}: waived row requires waiver_reason"); errors += 1
                try:
                    actual = fingerprint(root, files)
                except (OSError, ValueError) as exc:
                    print(f"ERROR {label}: {exc}"); errors += 1; continue
                if expected in {"", "replace_with_sha256", "todo"}:
                    print(f"UNSET  {label}: fingerprint is not populated")
                    if status == "verified":
                        errors += 1
                elif actual != expected:
                    print(f"STALE  {label}: source fingerprint changed")
                    errors += 1
                else:
                    print(f"OK     {label}: fingerprint matches")
    except OSError as exc:
        print(f"ERROR: cannot read ledger: {exc}")
        return 2
    print(f"\nChecked {checked} ledger row(s); {errors} error(s).")
    return 1 if errors else 0

if __name__ == "__main__":
    sys.exit(main())
