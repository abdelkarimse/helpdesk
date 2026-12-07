package org.helpdesk.aiservice.service;

import io.minio.GetObjectArgs;
import io.minio.GetObjectResponse;
import io.minio.MinioClient;
import okhttp3.Headers;
import org.helpdesk.aiservice.client.TicketClient;
import org.helpdesk.aiservice.prompt.PromptLibrary;
import org.helpdesk.aiservice.repository.AiChatMessageRepository;
import org.helpdesk.aiservice.tool.HelpdeskToolbox;
import org.helpdesk.aiservice.tool.KnowledgeBaseTool;
import org.helpdesk.aiservice.tool.TicketAnalyticsTool;
import org.helpdesk.aiservice.tool.TicketLookupTool;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.test.util.ReflectionTestUtils;

import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AiAssistantServiceTest {

    private VectorStore vectorStore;
    private MinioClient minioClient;
    private AiAssistantService aiAssistantService;

    @BeforeEach
    void setUp() {
        ChatClient.Builder chatClientBuilder = mock(ChatClient.Builder.class);
        when(chatClientBuilder.build()).thenReturn(mock(ChatClient.class));
        vectorStore = mock(VectorStore.class);
        minioClient = mock(MinioClient.class);
        HelpdeskToolbox toolbox = new HelpdeskToolbox(
                mock(TicketLookupTool.class), mock(TicketAnalyticsTool.class), mock(KnowledgeBaseTool.class));
        aiAssistantService = new AiAssistantService(
                chatClientBuilder, vectorStore, toolbox, new PromptLibrary(), mock(TicketClient.class),
                minioClient, mock(AiChatMessageRepository.class));
        ReflectionTestUtils.setField(aiAssistantService, "bucket", "helpdesk-documents");
    }

    @Test
    void ingestsExtractedTextAndReplacesExistingDocumentChunks() throws Exception {
        when(minioClient.getObject(any(GetObjectArgs.class))).thenReturn(new GetObjectResponse(
                Headers.of(), "helpdesk-documents", "us-east-1", "generated-object-key",
                new ByteArrayInputStream(
                "The support policy requires identity verification before account changes."
                        .getBytes(StandardCharsets.UTF_8))));

        int chunkCount = aiAssistantService.ingestDocument(
                17L, "Account policy", "policy.txt", "generated-object-key", "text/plain");

        assertEquals(1, chunkCount);
        verify(vectorStore).delete(any(org.springframework.ai.vectorstore.filter.Filter.Expression.class));
        verify(vectorStore).add(argThat(chunks -> chunks.size() == 1
                && chunks.get(0).getText().contains("identity verification")
                && chunks.get(0).getMetadata().get("documentId").equals(17L)
                && chunks.get(0).getMetadata().get("title").equals("Account policy")));
    }

    @Test
    void rejectsDocumentsWithoutExtractableText() throws Exception {
        when(minioClient.getObject(any(GetObjectArgs.class)))
                .thenReturn(new GetObjectResponse(
                        Headers.of(), "helpdesk-documents", "us-east-1", "empty-object",
                        new ByteArrayInputStream(" \n\t ".getBytes(StandardCharsets.UTF_8))));

        assertThrows(RuntimeException.class,
                () -> aiAssistantService.ingestDocument(
                        18L, "Empty document", "empty.txt", "empty-object", "text/plain"));

        verifyNoInteractions(vectorStore);
    }
}
