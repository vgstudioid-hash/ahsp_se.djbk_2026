"""Verify calculable AHSP rows against retained PDF layout text.

The verifier is deliberately stricter than the extractor.  It promotes a row
only when its identity is complete and every runtime component can be traced
back to a named, unit-bearing, numeric row in the retained source evidence.
Rows with formulas, unresolved parameters, or TOC-only references remain held
for review.  Rebuild after extraction/reconciliation with:

    python3 scripts/audit-ahs-completeness.py
    python3 scripts/verify-ahs-source.py
"""

from __future__ import annotations

import collections
import hashlib
import json
import math
import re
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "public" / "data"
REPORTS = ROOT / "public" / "reports"
METHOD = "source-layout-cross-check-v1"
VERIFIED_ON = date.today().isoformat()
GROUPS = {"Tenaga kerja", "Bahan", "Peralatan", "Lain-lain"}


def read(path: Path):
    return json.loads(path.read_text())


def tokens(value: str) -> list[str]:
    return re.findall(r"[a-z]+|\d+", str(value).casefold())


def is_subsequence(needle: list[str], haystack: list[str]) -> bool:
    iterator = iter(haystack)
    return all(any(part == candidate for candidate in iterator) for part in needle)


def source_numbers(value: str) -> list[float]:
    value = str(value).strip()
    if not re.fullmatch(r"\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?", value):
        return []
    if "," in value:
        return [float(value.replace(".", "").replace(",", "."))]
    values = [float(value)]
    # A dot-only token can be a BM decimal (1.0000 = 1) or an Indonesian
    # thousands separator (1.000 = 1000).  The stored coefficient disambiguates
    # it, while the exact printed token must still be present in the evidence.
    if re.fullmatch(r"\d{1,3}(?:\.\d{3})+", value):
        values.append(float(value.replace(".", "")))
    return values


def close(left: float, right: float) -> bool:
    return math.isclose(left, right, rel_tol=0, abs_tol=1e-12)


def component_proof(component: dict, evidence: str) -> list[str]:
    failures = []
    name = str(component.get("name", "")).strip()
    unit = str(component.get("unit", "")).strip()
    coefficient = component.get("coefficient")
    source_coefficient = str(component.get("sourceCoefficient", "")).strip()
    if component.get("group") not in GROUPS:
        failures.append("kelompok komponen tidak valid")
    if not name:
        failures.append("nama komponen kosong")
    if not unit:
        failures.append("satuan komponen kosong")
    if not isinstance(coefficient, (int, float)) or not math.isfinite(coefficient) or coefficient < 0:
        failures.append("koefisien komponen tidak valid")
    parsed = source_numbers(source_coefficient)
    if not source_coefficient or source_coefficient not in evidence:
        failures.append("token koefisien tidak ditemukan pada bukti sumber")
    elif not parsed or not any(close(float(coefficient), value) for value in parsed):
        failures.append("nilai koefisien tidak sama dengan token sumber")
    evidence_tokens = tokens(evidence)
    name_tokens = tokens(name)
    if name_tokens and not is_subsequence(name_tokens, evidence_tokens):
        failures.append("nama komponen tidak berurutan pada bukti sumber")
    unit_tokens = tokens(unit)
    if unit_tokens and not is_subsequence(unit_tokens, evidence_tokens):
        failures.append("satuan komponen tidak ditemukan pada bukti sumber")
    code_tokens = tokens(component.get("code", ""))
    if code_tokens and not is_subsequence(code_tokens, evidence_tokens):
        failures.append("kode komponen tidak ditemukan pada bukti sumber")
    return failures


catalog_path = DATA / "ahs-catalog.json"
coverage_path = DATA / "ahs-coverage.json"
catalog = read(catalog_path)
coverage = read(coverage_path)
evidence = read(DATA / "ahs-source.json")
corrections = read(DATA / "ahs-corrections.json").get("entries", {})
reconciliation = {
    row["id"]: row
    for row in read(REPORTS / "audit-kelengkapan-ahs.json").get("entries", [])
}
verification_report_path = REPORTS / "verifikasi-sumber-ahsp.json"
previous_statuses = {}
if verification_report_path.exists():
    previous_statuses = {
        row["id"]: row.get("from")
        for row in read(verification_report_path).get("entries", [])
        if row.get("from")
    }

results = []
promoted = collections.Counter()
held = collections.Counter()
for item in catalog:
    stored_status = item.get("extractionStatus", "review")
    prior_verification = item.get("verification", {})
    automated = prior_verification.get("method") == METHOD
    original_status = (
        prior_verification.get("previousStatus")
        or previous_statuses.get(item["id"])
        or stored_status
        if automated
        else stored_status
    )
    source = evidence.get(item["id"], "")
    correction = corrections.get(item["id"])
    components = correction.get("components", item.get("components", [])) if correction else item.get("components", [])
    row_audit = reconciliation.get(item["id"], {})
    failures = []
    candidate = False

    if stored_status == "verified" and not automated:
        # Curated templates are retained as independently checked ground truth.
        item.setdefault(
            "verification",
            {
                "method": "curated-source-check",
                "verifiedOn": VERIFIED_ON,
                "componentCount": len(item.get("components", [])),
            },
        )
        results.append(
            {
                "id": item["id"],
                "docId": item["docId"],
                "page": item["page"],
                "code": item["code"],
                "from": original_status,
                "to": "verified",
                "method": "curated-source-check",
                "componentCount": len(item.get("components", [])),
                "failures": [],
            }
        )
        continue

    if original_status == "extracted" and not item.get("issues"):
        candidate = True
    elif original_status in {"review", "reference"} and correction:
        # Problem rows are promoted only when a second parser reconstructed the
        # rows and left no unresolved source lines.
        candidate = not row_audit.get("unresolved") and bool(row_audit.get("changes"))

    if not item.get("code") or not item.get("title") or not item.get("unit"):
        failures.append("identitas atau satuan hasil belum lengkap")
    if not components:
        failures.append("rincian komponen belum tersedia")
    if not source:
        failures.append("bukti teks sumber belum tersedia")
    for index, component in enumerate(components, 1):
        failures.extend(f"komponen {index}: {failure}" for failure in component_proof(component, source))

    if candidate and not failures:
        item["components"] = components
        item["extractionStatus"] = "verified"
        item["issues"] = []
        item["note"] = "Komponen, satuan, dan koefisien diverifikasi terhadap teks tata letak PDF sumber."
        item["verification"] = {
            "method": METHOD,
            "verifiedOn": VERIFIED_ON,
            "previousStatus": original_status,
            "componentCount": len(components),
            "evidenceSha256": hashlib.sha256(source.encode()).hexdigest(),
            "correctionApplied": bool(correction),
        }
        promoted[original_status] += 1
        target = "verified"
    else:
        if automated:
            item["extractionStatus"] = original_status
        if original_status == "extracted" and failures:
            item["extractionStatus"] = "review"
            notice = "Verifikasi sumber belum memastikan seluruh identitas komponen."
            item["issues"] = list(dict.fromkeys([*item.get("issues", []), notice, *failures]))
            item["note"] = "Perlu verifikasi: " + "; ".join(item["issues"][:4])
        item.pop("verification", None)
        held[item.get("extractionStatus", original_status)] += 1
        target = item.get("extractionStatus", original_status)

    results.append(
        {
            "id": item["id"],
            "docId": item["docId"],
            "page": item["page"],
            "code": item["code"],
            "from": original_status,
            "to": target,
            "method": METHOD if target == "verified" else "held",
            "componentCount": len(components),
            "failures": list(dict.fromkeys(failures)),
        }
    )

status_counts = collections.Counter(item["extractionStatus"] for item in catalog)
for document in coverage["documents"]:
    document["statuses"] = dict(
        collections.Counter(
            item["extractionStatus"] for item in catalog if item["docId"] == document["docId"]
        )
    )
coverage["statuses"] = dict(status_counts)
coverage["totalEntries"] = len(catalog)
coverage["verification"] = {
    "method": METHOD,
    "verifiedOn": VERIFIED_ON,
    "promoted": dict(promoted),
    "held": dict(held),
}

summary = {
    "schemaVersion": 1,
    "method": METHOD,
    "verifiedOn": VERIFIED_ON,
    "catalogEntries": len(catalog),
    "statusCounts": dict(status_counts),
    "promoted": dict(promoted),
    "held": dict(held),
    "verifiedComponents": sum(
        len(corrections.get(item["id"], {}).get("components", item.get("components", [])))
        for item in catalog
        if item["extractionStatus"] == "verified"
    ),
}

catalog_path.write_text(json.dumps(catalog, ensure_ascii=False, separators=(",", ":")))
coverage_path.write_text(json.dumps(coverage, ensure_ascii=False, indent=2))
verification_report_path.write_text(
    json.dumps({"summary": summary, "entries": results}, ensure_ascii=False, indent=2)
)
print(json.dumps(summary, ensure_ascii=False, indent=2))
