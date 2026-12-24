
from sqlalchemy import inspect, text
from database import engine

inspector = inspect(engine)

columns = [
    column["name"]
    for column in inspector.get_columns("applications")
]

if "Credit_Score" not in columns:

    with engine.begin() as connection:

        connection.execute(
            text("""
                ALTER TABLE applications
                ADD COLUMN Credit_Score FLOAT
            """)
        )

    print("Credit_Score column added successfully!")

else:

    print("Credit_Score already exists. No changes needed.")
