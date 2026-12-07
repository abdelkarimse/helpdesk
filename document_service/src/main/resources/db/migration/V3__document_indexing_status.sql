ALTER TABLE knowledge_documents ALTER COLUMN status DROP DEFAULT;

UPDATE knowledge_documents SET status = 'UPLOADED' WHERE status NOT IN ('UPLOADED', 'INDEXED', 'FAILED');

ALTER TABLE knowledge_documents ALTER COLUMN status TYPE VARCHAR(30);
ALTER TABLE knowledge_documents ALTER COLUMN status SET DEFAULT 'UPLOADED';

ALTER TABLE knowledge_documents ADD COLUMN chunk_count INTEGER;
ALTER TABLE knowledge_documents ADD COLUMN index_error TEXT;
ALTER TABLE knowledge_documents ADD COLUMN indexed_at TIMESTAMP;
ALTER TABLE knowledge_documents ADD COLUMN updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX idx_docs_created_at ON knowledge_documents(created_at);
