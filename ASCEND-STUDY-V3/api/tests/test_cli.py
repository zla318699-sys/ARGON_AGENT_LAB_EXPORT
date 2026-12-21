"""Admin CLI: the owner password comes from a hidden prompt, never from argv."""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy import text

from ascend_api import cli
from tests.conftest import Api, TestDatabase


def run_create_owner(database: TestDatabase, monkeypatch: pytest.MonkeyPatch, answers: list[str], email: str) -> int:
    prompts = iter(answers)
    monkeypatch.setenv("ASCEND_ENV", "test")
    monkeypatch.setenv("ASCEND_MIGRATION_DATABASE_URL", database.migrator_url)
    monkeypatch.setattr(cli.getpass, "getpass", lambda prompt="": next(prompts))
    return cli.main(
        [
            "create-owner",
            "--tenant-name",
            "معهد الاختبار",
            "--tenant-slug",
            f"cli-{uuid.uuid4().hex[:6]}",
            "--email",
            email,
            "--name",
            "Owner CLI",
        ]
    )


def test_create_owner_reads_password_from_hidden_prompt(
    database: TestDatabase, monkeypatch: pytest.MonkeyPatch, app: object
) -> None:
    email = f"cli.{uuid.uuid4().hex[:6]}@example.test"
    assert run_create_owner(database, monkeypatch, ["cli-owner-password-1", "cli-owner-password-1"], email) == 0
    with database.migrator.connect() as conn:
        role = conn.execute(
            text("SELECT m.role FROM public.tenant_memberships m JOIN public.users u ON u.id = m.user_id WHERE u.email = :e"),
            {"e": email},
        ).scalar()
    assert role == "owner"
    assert Api(app).login(email, "cli-owner-password-1").status_code == 200


def test_create_owner_refuses_mismatched_or_weak_passwords(database: TestDatabase, monkeypatch: pytest.MonkeyPatch) -> None:
    email = f"cli.{uuid.uuid4().hex[:6]}@example.test"
    assert run_create_owner(database, monkeypatch, ["cli-owner-password-1", "different-password-2"], email) != 0
    assert run_create_owner(database, monkeypatch, ["short", "short"], email) != 0


def test_cli_has_no_password_argument() -> None:
    parser = cli.build_parser()
    for action in parser._subparsers._group_actions[0].choices.values():  # type: ignore[union-attr]
        assert not any("password" in opt for a in action._actions for opt in a.option_strings)


def test_seed_demo_requires_a_password_from_the_environment(
    database: TestDatabase, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("ASCEND_ENV", "test")
    monkeypatch.setenv("ASCEND_MIGRATION_DATABASE_URL", database.migrator_url)
    monkeypatch.delenv("ASCEND_DEMO_PASSWORD", raising=False)
    assert cli.main(["seed-demo"]) != 0
    assert "ASCEND_DEMO_PASSWORD" in capsys.readouterr().err


def test_seed_demo_refuses_production(
    database: TestDatabase, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("ASCEND_MIGRATION_DATABASE_URL", database.migrator_url)
    monkeypatch.setenv("ASCEND_DEMO_PASSWORD", "demo-password-long-enough")
    monkeypatch.setenv("ASCEND_ENV", "production")
    assert cli.main(["seed-demo"]) != 0
    assert "production" in capsys.readouterr().err


def test_seed_demo_refuses_when_the_environment_is_not_named(database: TestDatabase, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ASCEND_MIGRATION_DATABASE_URL", database.migrator_url)
    monkeypatch.setenv("ASCEND_DEMO_PASSWORD", "demo-password-long-enough")
    monkeypatch.delenv("ASCEND_ENV", raising=False)
    assert cli.main(["seed-demo"]) != 0


def test_create_owner_explains_an_incomplete_production_configuration(
    database: TestDatabase, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.delenv("ASCEND_ENV", raising=False)
    monkeypatch.delenv("ASCEND_ALLOWED_ORIGINS", raising=False)
    monkeypatch.setenv("ASCEND_MIGRATION_DATABASE_URL", database.migrator_url)
    monkeypatch.setattr(cli.getpass, "getpass", lambda prompt="": "cli-owner-password-1")
    code = cli.main(
        ["create-owner", "--tenant-name", "معهد", "--tenant-slug", "cfg-check", "--email", "o@example.test", "--name", "O"]
    )
    err = capsys.readouterr().err
    assert code != 0
    assert "ASCEND_ALLOWED_ORIGINS" in err
    assert "Traceback" not in err and database.migrator_url not in err
