-- ============================================================
-- Learning Hub Schema Migration
-- Run this in your PostgreSQL database (psql or pgAdmin)
-- ============================================================

-- 1. Add node_type to topic_nodes ('choice' or 'auto')
ALTER TABLE topic_nodes ADD COLUMN IF NOT EXISTS node_type VARCHAR DEFAULT 'choice';

-- 2. Add description and difficulty to topic_nodes
ALTER TABLE topic_nodes ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE topic_nodes ADD COLUMN IF NOT EXISTS difficulty VARCHAR DEFAULT 'Beginner';
ALTER TABLE topic_nodes ADD COLUMN IF NOT EXISTS icon VARCHAR;

-- 3. Create node_resources table (replaces step_resources for node-level resources)
CREATE TABLE IF NOT EXISTS node_resources (
    id SERIAL PRIMARY KEY,
    node_id INTEGER NOT NULL REFERENCES topic_nodes(id) ON DELETE CASCADE,
    title VARCHAR NOT NULL,
    url VARCHAR NOT NULL,
    type VARCHAR NOT NULL,         -- 'video', 'article', 'course', 'documentation'
    platform VARCHAR,
    difficulty VARCHAR DEFAULT 'Beginner',  -- 'Beginner', 'Intermediate', 'Advanced'
    display_order INTEGER DEFAULT 0
);

-- 4. student_paths now tracks a sequence of visited nodes (the whole path)
-- Existing table is fine for tracking leaf-enrollment.
-- We add a node_sequence column to track the chosen path as JSON
ALTER TABLE student_paths ADD COLUMN IF NOT EXISTS path_sequence TEXT;  -- JSON array of node IDs

-- 5. student_node_progress — tracks which nodes the student has "completed"
CREATE TABLE IF NOT EXISTS student_node_progress (
    id SERIAL PRIMARY KEY,
    student_id INTEGER NOT NULL REFERENCES students(id),
    node_id INTEGER NOT NULL REFERENCES topic_nodes(id) ON DELETE CASCADE,
    is_completed BOOLEAN DEFAULT FALSE,
    completed_at TIMESTAMP,
    UNIQUE(student_id, node_id)
);
