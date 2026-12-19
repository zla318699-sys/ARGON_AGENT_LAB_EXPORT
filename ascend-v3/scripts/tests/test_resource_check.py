import pytest

import resource_check as rc

GIB = 1024**3


def test_passes_at_exact_minimums() -> None:
    assert rc.evaluate_gates(rc.MIN_RAM_BYTES, {"/work": rc.MIN_DISK_BYTES}) == []


def test_floors_match_the_spec() -> None:
    assert int(1.5 * GIB) == rc.MIN_RAM_BYTES
    assert 5 * GIB == rc.MIN_DISK_BYTES


def test_fails_below_ram_with_numbers_in_message() -> None:
    failures = rc.evaluate_gates(1 * GIB, {"/work": 10 * GIB})
    assert len(failures) == 1
    assert "RAM" in failures[0]
    assert "1.00 GiB" in failures[0]
    assert "1.50 GiB" in failures[0]


def test_fails_for_each_disk_below_floor() -> None:
    failures = rc.evaluate_gates(4 * GIB, {"/work": 4 * GIB, "C:\\": 2 * GIB})
    assert len(failures) == 2
    assert any("/work" in f and "4.00 GiB" in f and "5.00 GiB" in f for f in failures)
    assert any("C:\\" in f and "2.00 GiB" in f for f in failures)


def test_windows_checks_c_drive() -> None:
    assert rc.disk_paths("win32", "D:\\ASCEND-STUDY-V3") == ["D:\\ASCEND-STUDY-V3", "C:\\"]


def test_linux_checks_workspace_only() -> None:
    assert rc.disk_paths("linux", "/home/u/ascend-v3") == ["/home/u/ascend-v3"]


def test_parse_meminfo_reads_memavailable_in_bytes() -> None:
    text = "MemTotal:       16000000 kB\nMemFree:         100 kB\nMemAvailable:    2048 kB\n"
    assert rc.parse_meminfo(text) == 2048 * 1024


def test_parse_meminfo_without_memavailable_raises() -> None:
    with pytest.raises(ValueError, match="MemAvailable"):
        rc.parse_meminfo("MemTotal: 1 kB\n")


def test_main_returns_one_and_names_the_failure(capsys: pytest.CaptureFixture[str]) -> None:
    code = rc.main(["--workspace", "/work"], ram_reader=lambda: 1 * GIB, disk_reader=lambda _path: 50 * GIB)
    assert code == 1
    assert "RAM" in capsys.readouterr().out


def test_main_returns_zero_when_gates_pass(capsys: pytest.CaptureFixture[str]) -> None:
    code = rc.main(["--workspace", "/work"], ram_reader=lambda: 8 * GIB, disk_reader=lambda _path: 50 * GIB)
    assert code == 0
    assert "PASS" in capsys.readouterr().out
