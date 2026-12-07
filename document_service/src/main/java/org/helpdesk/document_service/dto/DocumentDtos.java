package org.helpdesk.document_service.dto;

import org.helpdesk.document_service.enums.DocumentStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public class DocumentDtos {

    public record UpdateIndexingStatusRequest(
            DocumentStatus status,
            Integer chunkCount,
            String error) {}

    public record DocumentSummary(
            Long id,
            String title,
            String fileName,
            DocumentStatus status,
            Integer chunkCount,
            String indexError,
            LocalDateTime indexedAt,
            LocalDateTime createdAt) {}

    public record KnowledgeBaseStats(
            long total,
            long indexedChunks,
            Map<String, Long> byStatus,
            LocalDateTime lastIndexedAt,
            List<DocumentSummary> pending,
            List<DocumentSummary> failed,
            LocalDateTime generatedAt) {}
}
