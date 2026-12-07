package org.helpdesk.document_service.controller;

import lombok.RequiredArgsConstructor;
import org.helpdesk.document_service.dto.DocumentDtos.KnowledgeBaseStats;
import org.helpdesk.document_service.dto.DocumentDtos.UpdateIndexingStatusRequest;
import org.helpdesk.document_service.entity.KnowledgeDocument;
import org.helpdesk.document_service.enums.DocumentStatus;
import org.helpdesk.document_service.service.DocumentService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/documents")
@RequiredArgsConstructor
public class DocumentController {

    private final DocumentService documentService;

    @PostMapping(value = "/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public KnowledgeDocument upload(
            @RequestPart("file") MultipartFile file,
            @RequestParam(required = false) String title,
            @RequestParam(defaultValue = "admin") String uploadedBy) {
        return documentService.upload(file, title, uploadedBy);
    }

    @GetMapping
    public List<KnowledgeDocument> list(
            @RequestParam(required = false) DocumentStatus status,
            @RequestParam(required = false) String title) {
        return documentService.findAll(status, title);
    }

    @GetMapping("/{id}")
    public KnowledgeDocument getById(@PathVariable Long id) {
        return documentService.findById(id);
    }

    @GetMapping("/stats")
    public KnowledgeBaseStats stats() {
        return documentService.stats();
    }

    @PutMapping("/{id}/indexing-status")
    public KnowledgeDocument updateIndexingStatus(
            @PathVariable Long id,
            @RequestBody UpdateIndexingStatusRequest request) {
        return documentService.updateIndexingStatus(id, request);
    }

    @PostMapping("/{id}/reindex")
    public KnowledgeDocument reindex(@PathVariable Long id) {
        return documentService.reindex(id);
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id) {
        documentService.delete(id);
    }
}
