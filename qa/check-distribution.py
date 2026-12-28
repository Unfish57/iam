"""Compare the actual distributed notices with the repository copies."""
import argparse
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[1]
FILES = [Path("LICENSE"), Path("THIRD_PARTY_NOTICES.md")]
FILES.extend(file.relative_to(ROOT) for file in sorted((ROOT / "LICENSES").glob("*.txt")))


def compare(path, content):
    if (ROOT / path).read_bytes() != content:
        raise ValueError(f"Notice mismatch: {path}")


def check_jars():
    for module in ("iam-common", "iam-client", "backend", "examples/orders"):
        jars = list((ROOT / module / "target").glob("*.jar"))
        if len(jars) != 1:
            raise ValueError(f"Expected a clean package in {module}")
        with ZipFile(jars[0]) as archive:
            for path in FILES:
                compare(path, archive.read("META-INF/" + path.as_posix()))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--java", action="store_true")
    parser.add_argument("--web", action="store_true")
    args = parser.parse_args()
    if not (args.java or args.web):
        parser.error("Specify --java and/or --web")
    if len(FILES) < 4:
        raise ValueError("Missing third-party notices")
    if args.java:
        check_jars()
    if args.web:
        for name in FILES:
            compare(name, (ROOT / "frontend/dist" / name).read_bytes())
    print("License and notice checks passed")
