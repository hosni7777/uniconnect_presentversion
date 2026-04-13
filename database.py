from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

SQLALCHEMY_DATABASE_URL = "postgresql://postgres:hs1234hs@localhost/jobplatformdb"

engine = create_engine(#to create the postrdb connection, we use create_engine() function from sqlalchemy. It takes the database URL as an argument and returns an engine object that can be used to interact with the database.
    SQLALCHEMY_DATABASE_URL
)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
#declarative_base():create a base class to define orm models (tables) in the database. It provides a foundation for defining the structure of the database tables and their relationships.
Base = declarative_base()

def get_db():#dependency injection function that provides a database session to the API endpoints. It creates a new session using the SessionLocal class, yields it to the caller, and ensures that the session is closed after use.
    db = SessionLocal()
    try:
        yield db   #this function bt5alina neftah el db use it then close it when we are done
    finally:
        db.close()

