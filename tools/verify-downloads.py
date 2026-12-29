"""Independently verify synthetic browser-check.cjs downloads with pypdf and PDFium.

Run on a fresh local work/browser-... test directory. Do not point at personal files.
"""
from __future__ import annotations

from contextlib import closing
import hashlib
import json
import re
import sys
from functools import lru_cache
from io import BytesIO
from pathlib import Path

import pypdf
import pypdfium2 as pdfium


def require(valid: bool, message: str) -> None:
    if not valid:
        raise ValueError(message)


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


@lru_cache(maxsize=100)
def inspect(data: bytes) -> tuple[list[int], list[str], str]:
    """Read independent text markers, then render without invoking pdf-lib."""
    parsed = pypdf.PdfReader(BytesIO(data), strict=True)
    ids = []
    pixels = []
    marker = ""
    with pdfium.PdfDocument(data) as pdf:
        require(len(parsed.pages) == len(pdf) > 0, "Page count mismatch")
        for position, page in enumerate(parsed.pages):
            match = re.search(r"\b(SAMPLE|CHECK)\s*(?:/\s*)?(\d+)\b", page.extract_text())
            require(match is not None, "Missing synthetic text marker")
            require(not marker or marker == match[1], "Mixed markers")
            marker = match[1]
            ids.append(int(match[2]))
            with closing(pdf[position]) as render_page:
                bitmap = render_page.render(scale=1)
                try:
                    raw = bytes(bitmap.buffer)
                    require(min(raw) < 128 and max(raw) > 240, "Unexpected blank rendering")
                    pixels.append(sha(raw))
                finally:
                    bitmap.close()
    return ids, pixels, marker


def verify(base: Path) -> None:
    base = base.resolve(strict=True)
    work = (Path(__file__).resolve().parent.parent / "work").resolve(strict=True)
    require(base.parent == work and base.name.startswith("browser-"), "Use a generated browser test directory")

    def load(filename: str) -> bytes:
        target = (base / filename).resolve(strict=True)
        require(target.is_relative_to(base), "Unexpected path outside test directory")
        return target.read_bytes()

    report = json.loads(load("report.json"))
    require(report["status"] == "passed" and report["runs"], "Browser checks did not pass")
    references: dict[int, str] = {}
    for idx in range(1, 16):
        ids, pixels, marker = inspect(load(f"inputs/虚构件-{90-idx}.pdf"))
        require(ids == [idx] and marker == "CHECK", "Invalid fixture")
        references[idx] = pixels[0]
    ids, pixels, marker = inspect(load("inputs/two.pdf"))
    require(ids == [31, 32] and marker == "CHECK", "Invalid multipage fixture")
    references.update(zip(ids, pixels))

    total = matched = samples = 0
    # Keep archived checks verifiable. Each newer set includes the preceding ones.
    expected_downloads = {"0.2.0-rc.1": 11, "0.2.0-rc.2": 13, "0.2.0-rc.3": 19}.get(report["version"], 21)
    for run in report["runs"]:
        documents = [d for d in report["documents"] if d["folder"].startswith(run["id"] + "/")]
        require(run.get("passed") and len(documents) == expected_downloads, "Incomplete browser result")
        if expected_downloads >= 13:
            updated = [d for d in documents if d["folder"] == run["id"] + "/revision"]
            require([d["expectedIds"] for d in updated] == [[31, 32, 1, 4, 5], [31, 32, 3]], "Revision missing")
        if expected_downloads >= 19:
            for group, names_and_pages in (
                ("team-a", [("甲队-正式报名.pdf", [1, 2]), ("甲队-复核.pdf", [3, 2])]),
                ("team-b", [("乙队-报名.pdf", [6, 7]), ("乙队-复核资料.pdf", [8, 7])]),
                ("practice-change", [("模拟同学-报名材料.pdf", [1, 2]), ("模拟同学-资格复核.pdf", [2])]),
            ):
                subset = [(d["name"], d["expectedIds"]) for d in documents if d["folder"] == run["id"] + "/" + group]
                require(subset == names_and_pages, "Wrong filename or page mapping for " + group)
        if expected_downloads >= 21:
            recovered = [(d["name"], d["expectedIds"]) for d in documents if d["folder"] == run["id"] + "/checked-revision"]
            require(recovered == [("核对组-报名材料.pdf", [2, 1, 4, 5]), ("核对组-资格复核.pdf", [2, 3])], "Wrong checklist after retry")
    require(len(report["documents"]) == expected_downloads * len(report["runs"]), "Incomplete run list")
    for record in report["documents"]:
        data = load(record["folder"] + "/" + record["name"])
        require(len(data) == record["bytes"] and sha(data) == record["sha256"], "File changed")
        ids, pixels, marker = inspect(data)
        require(marker == record["marker"] and ids == record["expectedIds"], "Wrong content or order")
        require(len(ids) == record["pageCount"], "Wrong length")
        total += len(ids)
        if marker == "CHECK":
            require(pixels == [references[i] for i in ids], "Output pixels differ from source")
            matched += len(ids)
        else:
            samples += len(ids)

    result = {
        "pypdf": pypdf.__version__, "pypdfium2": str(pdfium.PYPDFIUM_INFO),
        "sourceReportSHA256": sha(load("report.json")), "status": "passed",
        "downloads": len(report["documents"]), "pagesReadAndRendered": total,
        "pagesPixelMatchedToFixtures": matched, "samplePagesReadAndRendered": samples,
    }
    print(json.dumps(result, indent=2))
    destination = base / "independent.json"
    payload = json.dumps(result, indent=2) + "\n"
    if destination.exists():
        require(load("independent.json").decode("utf-8") == payload, "Results changed. Use a new test directory")
    else:
        with destination.open("x", encoding="utf-8", newline="\n") as stream:
            stream.write(payload)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python tools/verify-downloads.py work/browser-xxxxxx")
    verify(Path(sys.argv[1]))
