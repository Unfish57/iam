"""Build the IAM standalone variant from the pinned Nacos distribution."""
import hashlib
import shutil
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from zipfile import ZipFile, ZipInfo

CENTRAL = "https://repo.maven.apache.org/maven2/"
CACHE = Path("/cache")


def artifact(row):
    digest, previous, coordinate = row.split()
    jar = CACHE / Path(coordinate).name
    if jar.is_symlink():
        raise ValueError(f"Invalid cached JAR: {jar.name}")
    if not jar.is_file() or hashlib.sha256(jar.read_bytes()).hexdigest() != digest:
        subprocess.run([
            "curl", "--fail", "--silent", "--show-error", "--http1.1", "--retry", "6",
            "--retry-all-errors", "--connect-timeout", "10", "--max-time", "90",
            "--output", str(jar), CENTRAL + coordinate,
        ], check=True)
    if hashlib.sha256(jar.read_bytes()).hexdigest() != digest:
        raise ValueError(f"SHA-256 mismatch: {coordinate}")
    return previous, jar


def assemble():
    rows = Path("jars.lock").read_text().splitlines()
    with ThreadPoolExecutor(max_workers=4) as pool:
        jars = dict(pool.map(artifact, rows))
    if not jars or len(jars) != len(rows):
        raise ValueError("Empty lock file or duplicate replacement")

    # Derby comes from the external plugin directory, outside the Spring Boot JAR.
    plugins = Path("plugins")
    for old in plugins.glob("derby*.jar"):
        new = jars.pop(old.name)
        old.unlink()
        shutil.copyfile(new, plugins / new.name)

    server = Path("target/nacos-server.jar")
    replacements = {"BOOT-INF/lib/" + old: new for old, new in jars.items()}
    with ZipFile(server) as original, ZipFile("updated.jar", "w") as output:
        entries = set(original.namelist())
        missing = replacements.keys() - entries
        if missing:
            raise ValueError(f"Unexpected Nacos distribution, missing {missing}")
        for entry in original.infolist():
            if entry.filename in replacements:
                new = replacements[entry.filename]
                # Spring Boot's launcher requires uncompressed nested JARs.
                output.writestr(ZipInfo("BOOT-INF/lib/" + new.name, entry.date_time), new.read_bytes())
                continue
            data = original.read(entry)
            if entry.filename in ("BOOT-INF/classpath.idx", "BOOT-INF/layers.idx"):
                for old, new in replacements.items():
                    data = data.replace(old.encode(), ("BOOT-INF/lib/" + new.name).encode())
            output.writestr(entry, data)
    Path("updated.jar").replace(server)


if __name__ == "__main__":
    assemble()
