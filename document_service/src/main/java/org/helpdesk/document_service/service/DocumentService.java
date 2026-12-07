package org.helpdesk.document_service.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.helpdesk.document_service.dto.DocumentDtos.DocumentSummary;
import org.helpdesk.document_service.dto.DocumentDtos.KnowledgeBaseStats;
import org.helpdesk.document_service.dto.DocumentDtos.UpdateIndexingStatusRequest;
import org.helpdesk.document_service.entity.KnowledgeDocument;
import org.helpdesk.document_service.enums.DocumentStatus;
import org.helpdesk.document_service.messaging.DocumentEventPublisher;
import org.helpdesk.document_service.messaging.DocumentEventPublisher.DocumentUploadedEvent;
import org.helpdesk.document_service.repository.KnowledgeDocumentRepository;
import org.helpdesk.document_service.storage.RustFsObjectStorage;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Slf4j
@Service
@RequiredArgsConstructor
public class DocumentService {

    private static final int MAX_ERROR_LENGTH = 2000;

    private final KnowledgeDocumentRepository repository;
    private final DocumentEventPublisher eventPublisher;
    private final RustFsObjectStorage objectStorage;

    @Transactional
    public KnowledgeDocument upload(MultipartFile file, String title, String uploadedBy) {
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A non-empty file is required");
        }

        String originalFilename = file.getOriginalFilename();
        if (originalFilename == null || originalFilename.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The file must have a name");
        }

        String objectKey = objectStorage.upload(file);
        try {
            KnowledgeDocument doc = KnowledgeDocument.builder()
                    .title(title != null && !title.isBlank() ? title : originalFilename)
                    .fileName(originalFilename)
                    .contentType(file.getContentType())
                    .storageKey(objectKey)
                    .status(DocumentStatus.UPLOADED)
                    .uploadedBy(uploadedBy != null && !uploadedBy.isBlank() ? uploadedBy : "admin")
                    .build();

            KnowledgeDocument saved = repository.save(doc);
            eventPublisher.publishDocumentUploaded(
                    new DocumentUploadedEvent(
                            saved.getId(), saved.getTitle(), saved.getFileName(),
                            saved.getStorageKey(), saved.getContentType())
            );
            return saved;
        } catch (RuntimeException e) {
            try {
                objectStorage.delete(objectKey);
            } catch (RuntimeException cleanupError) {
                e.addSuppressed(cleanupError);
            }
            throw e;
        }
    }

    public List<KnowledgeDocument> findAll() {
        return repository.findAllByOrderByCreatedAtDesc();
    }

    public List<KnowledgeDocument> findAll(DocumentStatus status, String title) {
        if (status != null) {
            return repository.findByStatusOrderByCreatedAtDesc(status);
        }
        if (title != null && !title.isBlank()) {
            return repository.findByTitleContainingIgnoreCaseOrderByCreatedAtDesc(title.trim());
        }
        return findAll();
    }

    public KnowledgeDocument findById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Knowledge document not found: " + id));
    }

    @Transactional
    public KnowledgeDocument updateIndexingStatus(Long id, UpdateIndexingStatusRequest request) {
        if (request == null || request.status() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "An indexing status is required");
        }

        KnowledgeDocument document = findById(id);
        DocumentStatus status = request.status();
        document.setStatus(status);

        if (status == DocumentStatus.INDEXED) {
            document.setChunkCount(request.chunkCount());
            document.setIndexError(null);
            document.setIndexedAt(LocalDateTime.now());
        } else if (status == DocumentStatus.FAILED) {
            document.setChunkCount(null);
            document.setIndexError(truncate(request.error()));
            document.setIndexedAt(null);
        } else {
            document.setChunkCount(null);
            document.setIndexError(null);
            document.setIndexedAt(null);
        }

        log.info("Document #{} indexing status set to {}", id, status);
        return repository.save(document);
    }

    @Transactional
    public KnowledgeDocument reindex(Long id) {
        KnowledgeDocument document = findById(id);
        document.setStatus(DocumentStatus.UPLOADED);
        document.setChunkCount(null);
        document.setIndexError(null);
        document.setIndexedAt(null);
        KnowledgeDocument saved = repository.save(document);

        eventPublisher.publishDocumentUploaded(
                new DocumentUploadedEvent(
                        saved.getId(), saved.getTitle(), saved.getFileName(),
                        saved.getStorageKey(), saved.getContentType())
        );
        return saved;
    }

    @Transactional
    public void delete(Long id) {
        KnowledgeDocument document = findById(id);
        repository.delete(document);
        objectStorage.delete(document.getStorageKey());
    }

    public KnowledgeBaseStats stats() {
        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (DocumentStatus status : DocumentStatus.values()) {
            byStatus.put(status.name(), repository.countByStatus(status));
        }

        return new KnowledgeBaseStats(
                repository.count(),
                repository.sumChunkCountByStatus(DocumentStatus.INDEXED),
                byStatus,
                repository.findTopByStatusOrderByIndexedAtDesc(DocumentStatus.INDEXED)
                        .map(KnowledgeDocument::getIndexedAt)
                        .orElse(null),
                summaries(DocumentStatus.UPLOADED),
                summaries(DocumentStatus.FAILED),
                LocalDateTime.now());
    }

    private List<DocumentSummary> summaries(DocumentStatus status) {
        return repository.findByStatusOrderByCreatedAtDesc(status).stream()
                .map(document -> new DocumentSummary(
                        document.getId(),
                        document.getTitle(),
                        document.getFileName(),
                        document.getStatus(),
                        document.getChunkCount(),
                        document.getIndexError(),
                        document.getIndexedAt(),
                        document.getCreatedAt()))
                .toList();
    }

    private static String truncate(String error) {
        if (error == null || error.isBlank()) {
            return "Indexing failed without a reported cause";
        }
        return error.length() <= MAX_ERROR_LENGTH ? error : error.substring(0, MAX_ERROR_LENGTH);
    }
}
