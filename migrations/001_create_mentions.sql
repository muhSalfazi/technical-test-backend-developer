-- Up Migration: 001_create_mentions.sql

CREATE TABLE IF NOT EXISTS mentions (
    id BIGSERIAL PRIMARY KEY,
    external_id VARCHAR(255) NOT NULL,
    source VARCHAR(100) NOT NULL,
    title TEXT NULL,
    content TEXT NOT NULL,
    raw_content TEXT NULL,
    url TEXT NOT NULL,
    author VARCHAR(255) NULL,
    published_at TIMESTAMPTZ NULL,
    engagement INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    -- Database-level uniqueness for idempotent ingestion
    CONSTRAINT uq_mentions_source_external_id UNIQUE (source, external_id)
);

-- Index 1: Optimizes stable sorting (ORDER BY published_at DESC, id DESC) and date filtering (from, to)
CREATE INDEX IF NOT EXISTS idx_mentions_published_at_id 
    ON mentions (published_at DESC NULLS LAST, id DESC);

-- Index 2: Optimizes composite filter queries (WHERE source = $1 ORDER BY published_at DESC)
CREATE INDEX IF NOT EXISTS idx_mentions_source_published_at 
    ON mentions (source, published_at DESC NULLS LAST);

-- Index 3: Optimizes stats aggregation (GROUP BY day) excluding NULL publication dates
CREATE INDEX IF NOT EXISTS idx_mentions_published_at 
    ON mentions (published_at) 
    WHERE published_at IS NOT NULL;
