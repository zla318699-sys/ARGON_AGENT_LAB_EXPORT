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

        def user(tenant: Tenant, email: str, name: str, role: Role) -> User:
            return User(tenant_id=tenant.id, email=email, display_name=name, role=role, password_hash=pw)

        owner = user(demo, "owner@ascend.demo", "مالك المنصة", Role.owner)
        student = user(demo, "student@ascend.demo", "طالب تجريبي", Role.student)
        outsider = user(other, "student@other.demo", "طالب من معهد آخر", Role.student)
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
            db.add(
                StudyTask(
                    tenant_id=demo.id,
                    user_id=student.id,
                    subject_id=by_code[code].id,
                    kind=kind,
                    title=title,
                    minutes=minutes,
                    due_on=due,
                )
            )


def main() -> None:
    url = os.environ.get("ASCEND_MIGRATION_DATABASE_URL")
    password = os.environ.get("ASCEND_DEMO_PASSWORD")
    if not url or not password:
        sys.exit("Set ASCEND_MIGRATION_DATABASE_URL and ASCEND_DEMO_PASSWORD.")
    engine = create_engine(url)
    seed_demo(engine, password)
    with Session(engine) as db:
        seeded = db.scalar(select(User).where(User.email == "student@ascend.demo"))
        print("Seeded", seeded.email if seeded else "nothing")


if __name__ == "__main__":
    main()
