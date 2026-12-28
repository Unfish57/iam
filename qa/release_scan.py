"""Inventory the actual Compose targets and classify raw Trivy results."""
import hashlib
import json
import re
import subprocess
import sys
from collections import Counter
from datetime import date, datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
# Official SILO release SBOMs. See deploy/storage/SECURITY.md for the patch chain.
SILO = {
    "arm64": "52ad6d0cd9b00ad01e056d99a96869eb1ab9c024d6dc4a5c6892c705714d0979",
    "amd64": "daca21050b79f3c7963da16a9af243a8af65dcee69beeed347de123dedbb9b7d",
}
REVIEW_BY = date(2027, 3, 26)
SILO_MODULE = "github.com/minio/minio"
SILO_VERSION = "v0.0.0-20261225171949-a5b4d63c3efe"
# Verify that Trivy actually inventoried the relevant ecosystem, not just the base OS.
REQUIRED = {
    "jre": {"alpine": {"libcrypto3"}},
    "redis": {"alpine": {".redis-rundeps"}},
    "mysql": {"oracle": {"mysql-community-server-minimal"}},
    "maven": {"jar": {"org.apache.maven:maven-core", "com.google.guava:guava"}},
    "nacos": {"jar": {"com.alibaba.nacos:nacos-server", "com.alibaba.nacos:nacos-core"}},
    "node": {"alpine": {"libcrypto3"}},
    "node-builder": {"node-pkg": {"pnpm"}},
    "storage": {"gobinary": {SILO_MODULE, "stdlib"}},
}


def timestamp(value):
    # Trivy uses RFC3339Nano. Python 3.9 accepts only 3 or 6 fractional digits.
    value = re.sub(r"\.(\d+)", lambda m: "." + m[1][:6].ljust(6, "0"), value)
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


def check_db():
    now = datetime.now(timezone.utc)
    for kind in ("db", "java-db"):
        stamp = ROOT / "target/trivy-cache" / kind / "metadata.json"
        data = json.loads(stamp.read_text())
        if not timestamp(data["UpdatedAt"]) <= now < timestamp(data["NextUpdate"]):
            raise ValueError(f"Trivy {kind} snapshot outside update window")
        print(kind, data["UpdatedAt"])


def inventory():
    """Fail if a Compose service no longer uses a known, reproducible build shape."""
    targets = set()
    for file in [*ROOT.glob("compose*.yaml"), ROOT / "qa/compose.yaml"]:
        if file.name == "compose.restore.yaml":
            file = ROOT / "compose.yaml"
            extra = ["-f", "compose.restore.yaml"]
        else:
            extra = []
        result = subprocess.check_output(
            ["docker", "compose", "-f", str(file), *extra, "config",
             "--no-interpolate", "--format", "json"], cwd=ROOT
        )
        for name, service in json.loads(result)["services"].items():
            build = service.get("build", {})
            context = Path(build.get("context", "")).resolve()
            target = build.get("target", "")
            if (service.get("image") or context.parent != ROOT / "deploy"
                    or not re.fullmatch("[a-z0-9-]+", context.name)
                    or not re.fullmatch("[a-z0-9-]*", target)
                    or build.get("dockerfile", "Dockerfile") != "Dockerfile"
                    or set(build) - {"context", "dockerfile", "target"}):
                raise ValueError(f"Unsupported build for {file.name}/{name}, review scan coverage")
            for line in (context / "Dockerfile").read_text().splitlines():
                if line.upper().startswith("FROM "):
                    base = line.split()[1]
                    if base not in {"scratch", "runtime"} and not re.fullmatch(r".+@sha256:[0-9a-f]{64}", base):
                        raise ValueError(f"Unpinned image: {base}")
            targets.add((context.name, target))
    for context, target in sorted(targets):
        print(context, target)


def silo_fixed(name, row, hit, arch, digest, today):
    """A fix in a fork is valid only for the reviewed binary and the exact finding."""
    return (
        name == "storage" and today <= REVIEW_BY
        and arch in SILO and digest == SILO[arch]
        and row.get("Type") == "gobinary" and row.get("Target") == "usr/bin/silo"
        and hit["Severity"] == "HIGH" and hit["VulnerabilityID"] == "CVE-2026-39414"
        and hit["PkgName"] == SILO_MODULE and hit["InstalledVersion"] == SILO_VERSION
    )


def check_image(path, report):
    name = path.stem
    metadata = report["Metadata"]
    config = metadata["ImageConfig"]
    # Docker image IDs may refer to an index. Compare ordered uncompressed layer IDs.
    layers = json.loads((path.parent.parent / f"{name}.layers").read_text())
    if (report["ArtifactType"] != "container_image" or config["os"] != "linux"
            or not layers or not all(re.fullmatch(r"sha256:[0-9a-f]{64}", layer) for layer in layers)
            or metadata["DiffIDs"] != layers or config["rootfs"]["diff_ids"] != layers):
        raise ValueError(f"Image mismatch: {name}")
    rows = report["Results"]
    if name != "storage" and not any(r.get("Packages") and r.get("Class") == "os-pkgs" for r in rows):
        raise ValueError(f"No OS package inventory: {name}")
    for kind, required in REQUIRED.get(name, {}).items():
        present = {p["Name"] for row in rows if row["Type"] == kind for p in row.get("Packages", [])}
        if required - present:
            raise ValueError(f"Missing packages in {name}: {sorted(required - present)}")
    if name == "storage" and not any(
        p["Name"] == SILO_MODULE and p.get("Version") == SILO_VERSION
        for row in rows if row["Type"] == "gobinary" and row["Target"] == "usr/bin/silo"
        for p in row.get("Packages", [])
    ):
        raise ValueError("Unrecognized SILO module or binary path")
    return config["architecture"]


def summarize(reports):
    targets = ["-".join(line.split()) for line in (reports.parent / "targets").read_text().splitlines()]
    actual = {p.stem for p in reports.glob("*.json")}
    if ("java" in targets or len(set(targets)) != len(targets) or not set(REQUIRED) <= set(targets)
            or actual != set(targets) | {"java"}):
        raise ValueError("Incomplete or conflicting release scan")
    summary = {}
    total = fixed = 0
    for path in sorted(reports.glob("*.json")):
        report = json.loads(path.read_text())
        rows = report["Results"]
        name = path.stem
        count = sum(len(row.get("Packages", [])) for row in rows)
        if not count:
            raise ValueError(f"No packages in {name}")
        arch = digest = None
        if name == "java":
            if report["ArtifactType"] != "filesystem":
                raise ValueError("Expected application filesystem scan")
            for module in ("iam-service", "orders-example"):
                if not any(pkg["Name"] == f"com.iam:{module}"
                           and re.fullmatch(fr"{module}-[^/]+\.jar", pkg.get("FilePath", ""))
                           for row in rows if row["Type"] == "jar"
                           for pkg in row.get("Packages", [])):
                    raise ValueError(f"Missing executable JAR: {module}")
        else:
            arch = check_image(path, report)
        if name == "storage":
            digest = hashlib.sha256((reports.parent / "silo").read_bytes()).hexdigest()
            if arch not in SILO or SILO[arch] != digest:
                raise ValueError("Unreviewed SILO binary. Verify the release SBOM and patch history.")
        counts = Counter()
        reviewed = 0
        for row in rows:
            for hit in row.get("Vulnerabilities", []):
                counts[hit["Severity"]] += 1
                if hit["Severity"] not in {"LOW", "MEDIUM", "HIGH", "CRITICAL"}:
                    print(name, hit["Severity"], hit["PkgName"], hit["VulnerabilityID"], "REVIEW")
                if hit["Severity"] not in ("HIGH", "CRITICAL"):
                    continue
                total += 1
                resolved = not reviewed and silo_fixed(name, row, hit, arch, digest, date.today())
                reviewed += int(resolved)
                print(name, hit["Severity"], hit["PkgName"], hit["InstalledVersion"],
                      hit["VulnerabilityID"], "vendor-patched" if resolved else "BLOCK")
        fixed += reviewed
        print(name, count, "packages", dict(counts), "vendor-patched", reviewed)
        summary[name] = dict(packages=count, raw=counts, vendorPatched=reviewed)
        if digest:
            summary[name].update(arch=arch, sha256=digest)
    (reports.parent / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    print(f"原始严重和高危匹配 {total}，精确核实上游已修复 {fixed}，待处理 {total - fixed}")
    return int(total != fixed)


if __name__ == "__main__":
    if sys.argv[1:] == ["--inventory"]:
        inventory()
    elif sys.argv[1:] == ["--check-db"]:
        check_db()
    else:
        sys.exit(summarize(Path(sys.argv[1])))
