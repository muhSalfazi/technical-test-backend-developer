SELECT 'CREATE DATABASE mentions_test_db'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'mentions_test_db')\gexec
