#!/usr/bin/env python3

import sys
import os
sys.path.append('backend')

from app.database import create_tables, engine
from app.models.service import Service
from sqlalchemy import inspect

def test_database():
    print("Testing database connection and table creation...")

    try:
        # Test connection
        connection = engine.connect()
        print("✅ Database connection successful")

        # Create tables
        create_tables()
        print("✅ Tables created")

        # Check if table exists
        inspector = inspect(engine)
        tables = inspector.get_table_names()
        print(f"📋 Existing tables: {tables}")

        if 'services' in tables:
            print("✅ Services table exists")
            # Check table structure
            columns = inspector.get_columns('services')
            print(f"📊 Table structure: {[col['name'] for col in columns]}")
        else:
            print("❌ Services table does not exist")

        connection.close()

    except Exception as e:
        print(f"❌ Error: {e}")
        return False

    return True

if __name__ == "__main__":
    test_database()
