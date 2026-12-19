"""Resource gate (build prompt, section 16): check free RAM and free disk before heavy work.

Standard library only, so it runs on the Windows laptop and in CI before any dependency is installed.
Usage: python scripts/resource_check.py [--workspace PATH]
"""

from __future__ import annotations

import argparse
import ctypes
import shutil
import sys
from collections.abc import Callable
from pathlib import Path

GIB = 1024**3
MIN_RAM_BYTES = int(1.5 * GIB)
MIN_DISK_BYTES = 5 * GIB


def _gib(value: int) -> str:
    return f"{value / GIB:.2f} GiB"


def evaluate_gates(ram_available: int, disk_free: dict[str, int]) -> list[str]:
    """Return one sentence per failed gate; an empty list means every gate passed."""
    failures: list[str] = []
    if ram_available < MIN_RAM_BYTES:
        failures.append(
            f"RAM: {_gib(ram_available)} free, needs at least {_gib(MIN_RAM_BYTES)}. Close other apps first."
        )
    for path, free in disk_free.items():
        if free < MIN_DISK_BYTES:
            failures.append(f"Disk {path}: {_gib(free)} free, needs at least {_gib(MIN_DISK_BYTES)}.")
    return failures


def disk_paths(platform: str, workspace: str) -> list[str]:
    """The workspace disk, plus C: on Windows (the spec's floor is for C:)."""
    paths = [workspace]
    if platform == "win32" and workspace.rstrip("\\").upper() != "C:":
        paths.append("C:\\")
    return paths


def parse_meminfo(text: str) -> int:
    for line in text.splitlines():
        if line.startswith("MemAvailable:"):
            return int(line.split()[1]) * 1024
    raise ValueError("MemAvailable is missing from /proc/meminfo")


class _MemoryStatusEx(ctypes.Structure):
    _fields_ = [
        ("dwLength", ctypes.c_ulong),
        ("dwMemoryLoad", ctypes.c_ulong),
        ("ullTotalPhys", ctypes.c_ulonglong),
        ("ullAvailPhys", ctypes.c_ulonglong),
        ("ullTotalPageFile", ctypes.c_ulonglong),
        ("ullAvailPageFile", ctypes.c_ulonglong),
        ("ullTotalVirtual", ctypes.c_ulonglong),
        ("ullAvailVirtual", ctypes.c_ulonglong),
        ("ullAvailExtendedVirtual", ctypes.c_ulonglong),
    ]


def read_ram_available() -> int:
    if sys.platform == "win32":
        status = _MemoryStatusEx()
        status.dwLength = ctypes.sizeof(_MemoryStatusEx)
        if not ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status)):  # type: ignore[attr-defined,unused-ignore]
            raise OSError("GlobalMemoryStatusEx failed")
        return int(status.ullAvailPhys)
    return parse_meminfo(Path("/proc/meminfo").read_text(encoding="ascii"))


def disk_free(path: str) -> int:
    return shutil.disk_usage(path).free


def main(
    argv: list[str] | None = None,
    *,
    ram_reader: Callable[[], int] = read_ram_available,
    disk_reader: Callable[[str], int] = disk_free,
) -> int:
    parser = argparse.ArgumentParser(description="ASCEND resource gate (section 16).")
    parser.add_argument("--workspace", default=str(Path(__file__).resolve().parent.parent))
    args = parser.parse_args(argv)

    ram = ram_reader()
    disks = {path: disk_reader(path) for path in disk_paths(sys.platform, args.workspace)}
    print(f"RAM available: {_gib(ram)} (floor {_gib(MIN_RAM_BYTES)})")
    for path, free in disks.items():
        print(f"Disk free {path}: {_gib(free)} (floor {_gib(MIN_DISK_BYTES)})")

    failures = evaluate_gates(ram, disks)
    for failure in failures:
        print(f"FAIL {failure}")
    print("Resource gate: FAIL" if failures else "Resource gate: PASS")
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
