from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker, scoped_session

from config import Config
from models import Base

engine = create_engine(
    Config.SQLALCHEMY_DATABASE_URI,
    future=True,
    connect_args={"check_same_thread": False}
    if Config.SQLALCHEMY_DATABASE_URI.startswith("sqlite")
    else {},
)

SessionFactory = sessionmaker(bind=engine, autoflush=False, autocommit=False)
SessionLocal = scoped_session(SessionFactory)


def init_db():
    """Create database tables if they do not exist and apply lightweight column migrations."""
    Base.metadata.create_all(bind=engine)
    if Config.SQLALCHEMY_DATABASE_URI.startswith("sqlite"):
        with engine.connect() as conn:
            cols = {
                row[1]
                for row in conn.execute(text("PRAGMA table_info(monitoring_runs)")).fetchall()
            }
            for col_name, col_type in [
                ("t1_scene_id", "VARCHAR(128)"),
                ("t2_scene_id", "VARCHAR(128)"),
                ("error_message", "TEXT"),
            ]:
                if col_name not in cols:
                    conn.execute(
                        text(f"ALTER TABLE monitoring_runs ADD COLUMN {col_name} {col_type}")
                    )
            conn.commit()
