"""Provision the first non-demo administrator from the API host's terminal."""
from getpass import getpass

from pydantic import ValidationError
from sqlalchemy import select

from .database import SessionLocal
from .models import Operator, Role
from .password_policy import PASSWORD_REQUIREMENTS
from .schemas.operator import OperatorCreate
from .services import operator_service


def main() -> None:
    with SessionLocal() as db:
        if db.scalar(select(Operator.id).where(Operator.role == Role.SUPERADMIN).limit(1)):
            raise SystemExit("An administrator already exists. Create additional accounts in Accounts.")
        username = input("Username: ").strip()
        display_name = input("Display name: ").strip()
        password = getpass("New password: ")
        if password != getpass("Confirm password: "):
            raise SystemExit("The passwords differ.")
        try:
            account = OperatorCreate(username=username, display_name=display_name, role=Role.SUPERADMIN, password=password)
        except ValidationError:
            raise SystemExit(f"Check the name, username and password. {PASSWORD_REQUIREMENTS}") from None
        operator_service.create(db, account.username, account.display_name, account.role, account.password)
        db.commit()
        print(f"Super admin {account.username} created.")


if __name__ == "__main__":
    main()
