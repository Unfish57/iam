"""Regression tests for the release gate. No Docker, network, or live DB required."""
import hashlib
import io
import json
import unittest
from contextlib import redirect_stdout
from datetime import datetime, timedelta, timezone
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

if __package__:
    from . import release_scan as scan
else:
    import release_scan as scan

HIT = dict(Severity="HIGH", VulnerabilityID="CVE-2026-39414",
           PkgName="github.com/minio/minio", InstalledVersion="v0.0.0-20261225171949-a5b4d63c3efe")
ROW = dict(Type="gobinary", Target="usr/bin/silo")


class VendorReviewTest(unittest.TestCase):
    def test_cached_databases_must_both_be_current(self):
        now = datetime.now(timezone.utc)
        current = dict(UpdatedAt=(now - timedelta(days=1)).isoformat(), NextUpdate=(now + timedelta(days=1)).isoformat())
        with TemporaryDirectory() as tmp, patch.object(scan, "ROOT", Path(tmp)), redirect_stdout(io.StringIO()):
            stamps = [Path(tmp, "target/trivy-cache", db, "metadata.json") for db in ("db", "java-db")]
            for stamp in stamps:
                stamp.parent.mkdir(parents=True)
                stamp.write_text(json.dumps(current))
            scan.check_db()
            for stamp in stamps:
                stamp.write_text(json.dumps(current | {"NextUpdate": now.isoformat()}))
                with self.assertRaises(ValueError):
                    scan.check_db()
                stamp.write_text(json.dumps(current))

    def test_exact_binary_and_expiration(self):
        for arch, digest in {
            "arm64": "52ad6d0cd9b00ad01e056d99a96869eb1ab9c024d6dc4a5c6892c705714d0979",
            "amd64": "daca21050b79f3c7963da16a9af243a8af65dcee69beeed347de123dedbb9b7d",
        }.items():
            with self.subTest(arch=arch):
                def accepted(day, platform=arch):
                    return scan.silo_fixed("storage", ROW, HIT, platform, digest, day)

                self.assertTrue(accepted(scan.REVIEW_BY))
                self.assertFalse(accepted(scan.REVIEW_BY + timedelta(days=1)))
                self.assertFalse(accepted(scan.REVIEW_BY, "amd64" if arch == "arm64" else "arm64"))
                self.assertFalse(accepted(scan.REVIEW_BY, "unknown"))

    def test_other_findings_are_not_covered(self):
        digest = scan.SILO["arm64"]
        for field, value in (("Severity", "CRITICAL"), ("VulnerabilityID", "CVE-2026-0000"),
                             ("PkgName", "github.com/minio/other"), ("InstalledVersion", "v1.0.0"),
                             ("Type", "jar"), ("Target", "opt/bin/silo")):
            with self.subTest(field=field):
                row = ROW | {field: value} if field in ROW else ROW
                hit = HIT | {field: value} if field in HIT else HIT
                self.assertFalse(scan.silo_fixed("storage", row, hit, "arm64", digest, scan.REVIEW_BY))
        self.assertFalse(scan.silo_fixed("node", ROW, HIT, "arm64", digest, scan.REVIEW_BY))


class SummaryTest(unittest.TestCase):
    """Minimal Trivy rootfs and container_image reports with distinct Docker layer IDs."""

    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.reports = self.root / "reports"
        self.reports.mkdir()
        (self.root / "silo").write_bytes(b"fixture")
        (self.root / "targets").write_text("jre\nmaven\nmysql\nnacos\nnode\nnode builder\nredis\nstorage\n")
        jars = [dict(Name=f"com.iam:{name}", FilePath=f"{name}-1.jar") for name in ("iam-service", "orders-example")]
        self.write("java", dict(ArtifactType="filesystem", Results=[dict(Type="jar", Packages=jars)]))
        for name, required in scan.REQUIRED.items():
            layers = ["sha256:" + hashlib.sha256(name.encode()).hexdigest()]
            (self.root / f"{name}.layers").write_text(json.dumps(layers))
            config = dict(architecture="arm64", os="linux", rootfs=dict(diff_ids=layers))
            rows = []
            for kind, packages in required.items():
                category = "lang-pkgs" if kind in {"jar", "node-pkg", "gobinary"} else "os-pkgs"
                rows.append({"Type": kind, "Class": category,
                             "Packages": [dict(Name=p, Version=HIT["InstalledVersion"]) for p in sorted(packages)]})
            if name == "storage":
                rows[0].update(ROW, Vulnerabilities=[HIT])
            elif rows[0]["Class"] != "os-pkgs":
                rows.append({"Type": "alpine", "Class": "os-pkgs", "Packages": [{"Name": "busybox"}]})
            self.write(name, dict(ArtifactType="container_image", Results=rows,
                                  Metadata=dict(DiffIDs=layers, ImageConfig=config)))

    def write(self, name, report):
        (self.reports / f"{name}.json").write_text(json.dumps(report))

    def read(self, name):
        return json.loads((self.reports / f"{name}.json").read_text())

    def run_scan(self, day=scan.REVIEW_BY):
        self.log = io.StringIO()
        with patch.object(scan, "date") as clock, redirect_stdout(self.log), \
                patch.dict(scan.SILO, arm64=hashlib.sha256(b"fixture").hexdigest()):
            clock.today.return_value = day
            return scan.summarize(self.reports)

    def test_preserves_raw_hits_and_only_reviews_one(self):
        self.assertEqual(self.run_scan(), 0)
        self.assertEqual(self.run_scan(scan.REVIEW_BY + timedelta(days=1)), 1)
        report = self.read("storage")
        report["Results"][0]["Vulnerabilities"].extend(
            [HIT, HIT | {"Severity": "CRITICAL"}, HIT | {"VulnerabilityID": "another"}])
        self.write("storage", report)
        self.assertEqual(self.run_scan(), 1)
        summary = json.loads((self.root / "summary.json").read_text())["storage"]
        self.assertEqual(summary["raw"], {"HIGH": 3, "CRITICAL": 1})
        self.assertEqual(summary["vendorPatched"], 1)
        self.assertEqual(self.read("storage"), report)

    def test_unrated_is_visible_and_build_alerts_block(self):
        report = self.read("node-builder")
        report["Results"][0]["Vulnerabilities"] = [HIT | {"Severity": "UNKNOWN"}]
        self.write("node-builder", report)
        self.assertEqual(self.run_scan(), 0)
        self.assertIn("REVIEW", self.log.getvalue())
        report["Results"][0]["Vulnerabilities"].append(HIT)
        self.write("node-builder", report)
        self.assertEqual(self.run_scan(), 1)

    def test_missing_or_empty_inventory(self):
        for name in (*scan.REQUIRED, "java"):
            with self.subTest(name=name):
                report = self.read(name)
                damaged = self.read(name)
                damaged["Results"][0]["Packages"].pop()
                self.write(name, damaged)
                with self.assertRaises(ValueError):
                    self.run_scan()
                self.write(name, report)

    def test_different_binary_or_image(self):
        (self.root / "silo").write_bytes(b"other")
        with self.assertRaisesRegex(ValueError, "SILO"):
            self.run_scan()
        (self.root / "silo").write_bytes(b"fixture")
        self.write("node", self.read("node-builder"))
        with self.assertRaisesRegex(ValueError, "Image mismatch"):
            self.run_scan()

    def test_missing_report_or_unscanned_target(self):
        mysql = self.read("mysql")
        (self.reports / "mysql.json").unlink()
        with self.assertRaisesRegex(ValueError, "Incomplete"):
            self.run_scan()
        self.write("mysql", mysql)
        with (self.root / "targets").open("a") as targets:
            targets.write("another\n")
        with self.assertRaisesRegex(ValueError, "Incomplete"):
            self.run_scan()


if __name__ == "__main__":
    unittest.main()
