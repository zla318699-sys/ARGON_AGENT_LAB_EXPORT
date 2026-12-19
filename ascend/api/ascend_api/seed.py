"""Demo data for the Phase 1 slice. Runs as the schema owner, never in production."""

import os
import sys
from datetime import date, timedelta

from sqlalchemy import Engine, create_engine, delete, select
from sqlalchemy.orm import Session

from .models import Role, StudyTask, Subject, Tenant, User
from .security import hash_password

SUBJECTS = [
    ("switching", "Switching"),
    ("processors", "Processors"),
    ("computer-services", "Computer Services"),
    ("databases", "Databases"),
    ("visual-basic", "Visual Basic"),
    ("windows-systems", "Windows Systems"),
    ("technical-reports", "Technical Reports"),
]

DEMO_TENANT = "ascend-demo"
OTHER_TENANT = "other-institute"


def seed_demo(engine: Engine, password: str, today: date | None = None) -> None:
    today = today or date.today()
    pw = hash_password(password)
    with Session(engine) as db, db.begin():
        db.execute(delete(Tenant).where(Tenant.slug.in_([DEMO_TENANT, OTHER_TENANT])))
        db.flush()

        demo = Tenant(slug=DEMO_TENANT, name="ASCEND التجريبي")
        other = Tenant(slug=OTHER_TENANT, name="معهد آخر")
        db.add_all([demo, other])
        db.flush()

        owner = User(tenant_id=demo.id, email="owner@ascend.demo", display_name="مالك المنصة", role=Role.owner, password_hash=pw)
        student = User(tenant_id=demo.id, email="student@ascend.demo", display_name="طالب تجريبي", role=Role.student, password_hash=pw)
        outsider = User(tenant_id=other.id, email="student@other.demo", display_name="طالب من معهد آخر", role=Role.student, password_hash=pw)
        db.add_all([owner, student, outsider])
        db.flush()

        subjects = [Subject(tenant_id=demo.id, code=c, title=t, position=i) for i, (c, t) in enumerate(SUBJECTS)]
        db.add_all(subjects)
        db.add(Subject(tenant_id=other.id, code="secret", title="مادة معهد آخر", position=0))
        db.flush()

        by_code = {s.code: s for s in subjects}
        tasks = [
            ("study", "switching", "مفهوم الـCircuit Switching وPacket Switching", 25, today),
            ("recall", "databases", "استرجاع: المفاتيح الأساسية والأجنبية", 10, today),
            ("review", "processors", "مراجعة اليوم الرابع: دورة التعليمة", 15, today),
            ("review", "visual-basic", "مراجعة متأخرة: المتغيرات وأنواعها", 10, today - timedelta(days=1)),
        ]
        for kind, code, title, minutes, due in tasks:
            db.add(StudyTask(tenant_id=demo.id, user_id=student.id, subject_id=by_code[code].id,
                             kind=kind, title=title, minutes=minutes, due_on=due))


def main() -> None:
    url = os.environ.get("ASCEND_MIGRATION_DATABASE_URL")
    password = os.environ.get("ASCEND_DEMO_PASSWORD")
    if not url or not password:
        sys.exit("Set ASCEND_MIGRATION_DATABASE_URL and ASCEND_DEMO_PASSWORD.")
    engine = create_engine(url)
    seed_demo(engine, password)
    with Session(engine) as db:
        print("Seeded", db.scalar(select(User).where(User.email == "student@ascend.demo")).email)


if __name__ == "__main__":
    main()
