#!/usr/bin/env python3
"""Resource gate from the spec (section 16): run before heavy tasks.

Fails (exit 1) when free RAM is under 1.5 GiB or free disk under 5 GiB.
Warns when free RAM is under the 2 GiB target. Standard library only, so it
runs the same on the Windows laptop and in Linux CI.
"""

from __future__ import annotations

import ctypes
import json
import platform
import shutil
import sys
from pathlib import Path

GIB = 1024**3
MIN_RAM = 1.5 * GIB
TARGET_RAM = 2 * GIB
MIN_DISK = 5 * GIB


def free_ram_bytes() -> int | None:
    system = platform.system()
    if system == "Linux":
        for line in Path("/proc/meminfo").read_text().splitlines():
            if line.startswith("MemAvailable:"):
                return int(line.split()[1]) * 1024
        return None
    if system == "Windows":

        class MemoryStatus(ctypes.Structure):
            _fields_ = [
                ("dwLength", ctypes.c_ulong),
                ("dwMemoryLoad", ctypes.c_ulong),
                ("ullTotalPhys", ctypes.c_ulonglong),
                ("ullAvailPhys", ctypes.c_ulonglong),
                ("ullTotalPageFile", ctypes.c_ulonglong),
                ("ullAvailPageFile", ctypes.c_ulonglong),
                ("ullTotalVirtual", ctypes.c_ulonglong),
                ("ullAvailVirtual", ctypes.c_ulonglong),
                ("sullAvailExtendedVirtual", ctypes.c_ulonglong),
            ]

        status = MemoryStatus()
        status.dwLength = ctypes.sizeof(MemoryStatus)
        if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(status)):  # type: ignore[attr-defined]
            return int(status.ullAvailPhys)
        return None
    return None


def main() -> int:
    target = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent
    ram = free_ram_bytes()
    disk = shutil.disk_usage(target).free
    result = {
        "platform": platform.platform(),
        "free_ram_gib": None if ram is None else round(ram / GIB, 2),
        "free_disk_gib": round(disk / GIB, 2),
        "min_ram_gib": MIN_RAM / GIB,
        "target_ram_gib": TARGET_RAM / GIB,
        "min_disk_gib": MIN_DISK / GIB,
    }
    ok = disk >= MIN_DISK and (ram is None or ram >= MIN_RAM)
    result["status"] = "PASS" if ok else "FAIL"
    if ram is not None and MIN_RAM <= ram < TARGET_RAM:
        result["warning"] = "free RAM is under the 2 GiB target"
    if ram is None:
        result["warning"] = "could not read free RAM on this platform"
    print(json.dumps(result, ensure_ascii=False))
    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
