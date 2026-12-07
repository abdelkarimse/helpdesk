package org.helpdesk.aiservice.client;

import org.helpdesk.aiservice.enums.IndexingStatus;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public class DocumentViews {

    public record UpdateIndexingStatusRequest(
            IndexingStatus status,
            Integer chunkCount,
            String error) {}

    public record DocumentView(
            Long id,
            String title,
            String fileName,
            String contentType,
            String storageKey,
            IndexingStatus status,
            Integer chunkCount,
            String indexError,
            LocalDateTime indexedAt,
            String uploadedBy,
            LocalDateTime createdAt,
            LocalDateTime updatedAt) {}

    public record DocumentSummaryView(
            Long id,
            String title,
            String fileName,
            IndexingStatus status,
            Integer chunkCount,
            String indexError,
            LocalDateTime indexedAt,
            LocalDateTime createdAt) {}

    public record KnowledgeBaseStatsView(
            long total,
            long indexedChunks,
            Map<String, Long> byStatus,
            LocalDateTime lastIndexedAt,
            List<DocumentSummaryView> pending,
            List<DocumentSummaryView> failed,
            LocalDateTime generatedAt) {}
}
