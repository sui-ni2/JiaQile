"""Verify check-trial.cjs outputs with pypdf and PDFium. Synthetic runs only."""
from __future__ import annotations

import hashlib
import json
import re
import sys
from contextlib import closing
from io import BytesIO
from pathlib import Path

import pypdf
import pypdfium2 as pdfium


# Pin the synthetic inputs independently of the app and its embedded answer key.
# Review these hashes when the four fixtures are intentionally changed.
SOURCES = {
    "练习/A-72-报名表.pdf": ("A-72", 1, "c9ff807d6c02273c153670d3160e15a5920047e50023591b6eb5341850d134ec"),
    "练习/A-13-培训记录.pdf": ("A-13", 2, "e988e13e5917150b22414181a404459cd8e825153088b022da9ecbeda5031436"),
    "练习/A-26-活动说明.pdf": ("A-26", 1, "cbc3d9e1fd620a496bb2dda615ba98197961c8fcab58e020fae5960eb0ea0b24"),
    "补件/A-48-获奖证明.pdf": ("A-48", 1, "87c0fbc034d48c9fb8c2928dcac1f06ed0daff2d653cb4904121b4a63d938604"),
}
NAMES = {"first": ("青禾队-社团报名.pdf", "青禾队-活动审核.pdf"),
         "update": ("青禾队补件-社团报名.pdf", "青禾队补件-活动审核.pdf")}
FIRST = ["A-72/1", "A-13/1", "A-13/2"]
SECOND = ["A-13/1", "A-13/2", "A-26/1"]
ORDERS = {"first": (FIRST, SECOND), "update": (FIRST + ["A-48/1"], SECOND)}


def require(condition: bool, reason: str) -> None:
    if not condition:
        raise ValueError(reason)


def sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def render(data: bytes, order: list[str]) -> list[str]:
    parsed = pypdf.PdfReader(BytesIO(data), strict=True)
    pixels = []
    with pdfium.PdfDocument(data) as pdf:
        require(len(parsed.pages) == len(pdf) == len(order), "Incorrect page count")
        for index, expected in enumerate(order):
            text = parsed.pages[index].extract_text()
            codes = re.findall(r"\b(A-\d{2})\s*/\s*(\d+)\b", text)
            require("PRACTICE ONLY" in text and [f"{a}/{b}" for a, b in codes] == [expected],
                    "Wrong practice marker, material or page order")
            with closing(pdf[index]) as page:
                require(page.get_size() == (595, 842), "Unexpected page size")
                with closing(page.render(scale=1)) as image:
                    raw = bytes(image.buffer)
                    require(min(raw) < 128 and max(raw) > 240, "Blank page")
                    pixels.append(sha(raw))
    return pixels


def verify(base: Path) -> None:
    work = Path(__file__).resolve(strict=True).parents[1] / "work"
    base = base.absolute()
    require(base.parent == work and re.fullmatch(r"trial-check-[a-zA-Z0-9]+", base.name)
            and base.resolve(strict=True) == base and base.is_dir(), "Use a local work/trial-check-* directory")

    def read(relative: str, limit: int = 65536) -> bytes:
        path = base / relative
        require(path.resolve(strict=True) == path and path.is_file() and path.stat().st_size <= limit,
                "Unexpected file location or size")
        return path.read_bytes()

    def download(relative: str, record: dict) -> bytes:
        require(record["file"] == relative, "Unexpected download path")
        data = read(relative)
        require(len(data) == record["bytes"] and sha(data) == record["sha256"], "Download mismatch")
        return data

    raw = read("report.json")
    report = json.loads(raw)
    require(report["status"] == "passed" and report["runs"], "No successful trial runs")
    version = report["version"]
    require(re.fullmatch(r"\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?", version), "Unexpected version")
    require(sha(read("kit/START.html", 262144)) == report["startSHA256"], "Start page mismatch")
    require(sha(read(f"kit/JiaQile-{version}.html", 4194304)) == report["appSHA256"], "App mismatch")
    expected_note = (f"交齐了 {version} · 自助练习\n任务　补交获奖证明\n结果　已完成并核对"
                     "\n关注步骤　核对成品\n首次结果　名称和内容都正确").encode("utf-8")

    pixels = {}
    for path, (code, count, digest) in SOURCES.items():
        data = read("kit/" + path)
        require(sha(data) == digest, "Synthetic original changed")
        ids = [f"{code}/{n+1}" for n in range(count)]
        pixels.update(zip(ids, render(data, ids)))

    browsers = []
    documents = pages = 0
    for run in report["runs"]:
        name = run["browser"]
        require(name in {"chrome", "msedge", "chromium", "firefox", "webkit"} and name not in browsers
                and run["passed"] is True and run["externalRequests"] == 0, "Unexpected browser run")
        browsers.append(name)
        require(set(run["rounds"]) == set(ORDERS), "Missing or extra round")
        for phase, orders in ORDERS.items():
            records = run["rounds"][phase]
            require(len(records) == 2, "Missing or extra downloads")
            for filename, order, record in zip(NAMES[phase], orders, records):
                data = download(f"{name}/{phase}/{filename}", record)
                require(record["pages"] == len(order), "Reported page count changed")
                require(render(data, order) == [pixels[k] for k in order], "Output differs from original")
                documents += 1
                pages += len(order)
        require(run["rounds"]["first"][1]["sha256"] == run["rounds"]["update"][1]["sha256"],
                "Unchanged document was modified")
        require(download(f"{name}/交齐了-试用反馈.txt", run["feedback"]) == expected_note,
                "Unexpected text in the fixed-choice feedback")

    result = {
        "status": "passed", "sourceReportSHA256": sha(raw), "browsers": browsers,
        "pypdf": pypdf.__version__, "pypdfium2": str(pdfium.PYPDFIUM_INFO),
        "syntheticSources": len(SOURCES), "sourcePages": len(pixels), "pdfDownloads": documents,
        "pagesPixelMatchedToFixtures": pages, "feedbackDownloadsVerified": len(browsers),
    }
    payload = json.dumps(result, indent=2) + "\n"
    target = base / "independent.json"
    if target.exists():
        require(read("independent.json") == payload.encode(), "Evidence changed. Use a fresh test run")
    else:
        with target.open("xb") as stream:
            stream.write(payload.encode())
    print(payload, end="")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("Usage: python tools/verify-trial.py work/trial-check-xxxxxx")
    verify(Path(sys.argv[1]))
