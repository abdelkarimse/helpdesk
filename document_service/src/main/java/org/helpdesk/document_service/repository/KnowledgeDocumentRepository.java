package org.helpdesk.document_service.repository;

import org.helpdesk.document_service.entity.KnowledgeDocument;
import org.helpdesk.document_service.enums.DocumentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface KnowledgeDocumentRepository extends JpaRepository<KnowledgeDocument, Long> {

    List<KnowledgeDocument> findAllByOrderByCreatedAtDesc();

    List<KnowledgeDocument> findByStatusOrderByCreatedAtDesc(DocumentStatus status);

    List<KnowledgeDocument> findByTitleContainingIgnoreCaseOrderByCreatedAtDesc(String title);

    Optional<KnowledgeDocument> findTopByStatusOrderByIndexedAtDesc(DocumentStatus status);

    long countByStatus(DocumentStatus status);

    @Query("select coalesce(sum(d.chunkCount), 0) from KnowledgeDocument d where d.status = :status")
    long sumChunkCountByStatus(@Param("status") DocumentStatus status);
}
