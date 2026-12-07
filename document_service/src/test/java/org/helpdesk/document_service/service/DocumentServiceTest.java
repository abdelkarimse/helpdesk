package org.helpdesk.document_service.service;

import org.helpdesk.document_service.entity.KnowledgeDocument;
import org.helpdesk.document_service.messaging.DocumentEventPublisher;
import org.helpdesk.document_service.repository.KnowledgeDocumentRepository;
import org.helpdesk.document_service.storage.RustFsObjectStorage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class DocumentServiceTest {

    private KnowledgeDocumentRepository repository;
    private DocumentEventPublisher eventPublisher;
    private RustFsObjectStorage objectStorage;
    private DocumentService documentService;

    @BeforeEach
    void setUp() {
        repository = mock(KnowledgeDocumentRepository.class);
        eventPublisher = mock(DocumentEventPublisher.class);
        objectStorage = mock(RustFsObjectStorage.class);
        documentService = new DocumentService(repository, eventPublisher, objectStorage);
        when(repository.save(any(KnowledgeDocument.class)))
                .thenAnswer(invocation -> invocation.getArgument(0));
    }

    @Test
    void uploadStoresObjectKeyAndPublishesEvent() {
        MockMultipartFile file = new MockMultipartFile(
                "file", "../../unsafe-name.txt", "text/plain", "document contents".getBytes());
        when(objectStorage.upload(file)).thenReturn("documents/generated-object-key");

        KnowledgeDocument saved = documentService.upload(file, null, null);

        assertEquals("documents/generated-object-key", saved.getStorageKey());
        assertEquals(file.getOriginalFilename(), saved.getFileName());
        assertEquals(file.getOriginalFilename(), saved.getTitle());
        assertEquals("admin", saved.getUploadedBy());
        verify(eventPublisher).publishDocumentUploaded(any());
        verify(objectStorage).upload(file);
    }

    @Test
    void uploadRejectsEmptyFile() {
        MockMultipartFile file = new MockMultipartFile("file", "empty.txt", "text/plain", new byte[0]);

        assertThrows(ResponseStatusException.class, () -> documentService.upload(file, null, null));

        verifyNoInteractions(repository, eventPublisher, objectStorage);
    }
}
