CREATE TABLE knowledge_documents (
    id BIGSERIAL PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    content_type VARCHAR(100),
    storage_path VARCHAR(500) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'INDEXING',
    uploaded_by VARCHAR(120) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_docs_status ON knowledge_documents(status);
