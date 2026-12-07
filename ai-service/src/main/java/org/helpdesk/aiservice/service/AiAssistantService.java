package org.helpdesk.aiservice.service;

import feign.FeignException;
import io.minio.GetObjectArgs;
import io.minio.MinioClient;
import lombok.extern.slf4j.Slf4j;
import org.helpdesk.aiservice.client.TicketClient;
import org.helpdesk.aiservice.client.TicketViews.TicketDetail;
import org.helpdesk.aiservice.dto.AiDtos.ChatResponse;
import org.helpdesk.aiservice.dto.AiDtos.OperationsBriefingResponse;
import org.helpdesk.aiservice.dto.AiDtos.TicketAnalysisResponse;
import org.helpdesk.aiservice.dto.AiDtos.TriageResult;
import org.helpdesk.aiservice.entity.AiChatMessage;
import org.helpdesk.aiservice.enums.AnswerFormat;
import org.helpdesk.aiservice.enums.ChatRole;
import org.helpdesk.aiservice.exception.AiModelException;
import org.helpdesk.aiservice.prompt.PromptLibrary;
import org.helpdesk.aiservice.repository.AiChatMessageRepository;
import org.helpdesk.aiservice.tool.HelpdeskToolbox;
import org.helpdesk.aiservice.tool.TicketFormatter;
import org.springframework.ai.chat.client.ChatClient;
import org.springframework.ai.document.Document;
import org.springframework.ai.reader.tika.TikaDocumentReader;
import org.springframework.ai.transformer.splitter.TokenTextSplitter;
import org.springframework.ai.vectorstore.SearchRequest;
import org.springframework.ai.vectorstore.VectorStore;
import org.springframework.ai.vectorstore.filter.FilterExpressionBuilder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.io.InputStream;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
public class AiAssistantService {

    private static final Set<String> STRIPPABLE_FENCES = Set.of("", "html", "markdown", "md", "text");

    private final ChatClient chatClient;
    private final VectorStore vectorStore;
    private final HelpdeskToolbox toolbox;
    private final PromptLibrary prompts;
    private final TicketClient ticketClient;
    private final MinioClient minioClient;
    private final AiChatMessageRepository chatMessageRepository;

    @Value("${app.storage.s3.bucket:helpdesk-documents}")
    private String bucket;

    public AiAssistantService(
            ChatClient.Builder builder,
            VectorStore vectorStore,
            HelpdeskToolbox toolbox,
            PromptLibrary prompts,
            TicketClient ticketClient,
            MinioClient minioClient,
            AiChatMessageRepository chatMessageRepository) {
        this.chatClient = builder.build();
        this.vectorStore = vectorStore;
        this.toolbox = toolbox;
        this.prompts = prompts;
        this.ticketClient = ticketClient;
        this.minioClient = minioClient;
        this.chatMessageRepository = chatMessageRepository;
    }

    public int ingestDocument(
            Long documentId, String title, String fileName, String objectKey, String contentType) {
        try (InputStream input = minioClient.getObject(
                GetObjectArgs.builder().bucket(bucket).object(objectKey).build())) {
            InputStreamResource resource = new InputStreamResource(input) {
                @Override
                public String getFilename() {
                    return fileName;
                }
            };
            List<Document> extractedDocuments = new TikaDocumentReader(resource).get();
            List<Document> sourceDocuments = extractedDocuments.stream()
                    .filter(document -> document.getText() != null && !document.getText().isBlank())
                    .map(document -> new Document(document.getText(), Map.of(
                            "documentId", documentId,
                            "title", title == null ? "" : title,
                            "contentType", contentType == null ? "" : contentType,
                            "source", objectKey)))
                    .toList();
            if (sourceDocuments.isEmpty()) {
                throw new IllegalArgumentException("Document contains no extractable text");
            }

            List<Document> chunks = new TokenTextSplitter().apply(sourceDocuments);
            FilterExpressionBuilder filter = new FilterExpressionBuilder();
            vectorStore.delete(filter.eq("documentId", documentId).build());
            vectorStore.add(chunks);
            return chunks.size();
        } catch (Exception e) {
            throw new RuntimeException("Failed to ingest document " + documentId, e);
        }
    }

    public TriageResult triageTicket(String subject, String description) {
        String context = retrieveContext(subject + " " + description, 3);
        try {
            return chatClient.prompt()
                    .system(prompts.triageSystemPrompt(context))
                    .user("Subject: " + subject + "\nDescription: " + description)
                    .call()
                    .entity(TriageResult.class);
        } catch (RuntimeException e) {
            throw new AiModelException("The assistant could not triage this ticket.", e);
        }
    }

    public ChatResponse chat(String conversationId, String question, AnswerFormat requestedFormat) {
        if (question == null || question.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A question is required");
        }

        AnswerFormat format = AnswerFormat.resolve(requestedFormat);
        String resolvedConversationId =
                conversationId == null || conversationId.isBlank()
                        ? UUID.randomUUID().toString()
                        : conversationId;

        persist(resolvedConversationId, ChatRole.USER, question, null);

        String answer = callModel(
                prompts.chatSystemPrompt(format, retrieveContext(question, 4)), question, format);

        persist(resolvedConversationId, ChatRole.ASSISTANT, answer, null);
        return new ChatResponse(resolvedConversationId, answer, format, LocalDateTime.now());
    }

    public TicketAnalysisResponse analyzeTicket(Long ticketId, String focus, AnswerFormat requestedFormat) {
        AnswerFormat format = AnswerFormat.resolve(requestedFormat);
        TicketDetail ticket = fetchTicket(ticketId);

        String snapshot = TicketFormatter.detail(ticket);
        String context = retrieveContext(ticket.subject() + " " + ticket.description(), 4);
        String conversationId = "ticket-" + ticketId;

        persist(conversationId, ChatRole.USER,
                focus == null || focus.isBlank() ? "Analyse ticket #" + ticketId : focus, ticketId);

        String analysis = callModel(
                prompts.ticketAnalysisSystemPrompt(format),
                prompts.ticketAnalysisUserPrompt(ticketId, focus, snapshot, context),
                format);

        persist(conversationId, ChatRole.ASSISTANT, analysis, ticketId);
        return new TicketAnalysisResponse(ticketId, analysis, format, LocalDateTime.now());
    }

    public OperationsBriefingResponse operationsBriefing(
            String focus, int staleThresholdHours, AnswerFormat requestedFormat) {
        AnswerFormat format = AnswerFormat.resolve(requestedFormat);
        int staleHours = Math.clamp(staleThresholdHours, 1, 8760);

        String briefing = callModel(
                prompts.operationsBriefingSystemPrompt(format),
                prompts.operationsBriefingUserPrompt(focus, staleHours),
                format);

        return new OperationsBriefingResponse(briefing, format, staleHours, LocalDateTime.now());
    }

    public List<AiChatMessage> history(String conversationId) {
        return chatMessageRepository.findByConversationIdOrderByCreatedAtAsc(conversationId);
    }

    private TicketDetail fetchTicket(Long ticketId) {
        if (ticketId == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A ticket id is required");
        }
        try {
            return ticketClient.getById(ticketId);
        } catch (FeignException.NotFound e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found: " + ticketId);
        } catch (RuntimeException e) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE, "Ticket service is unreachable", e);
        }
    }

    private String callModel(String systemPrompt, String userPrompt, AnswerFormat format) {
        try {
            String answer = chatClient.prompt()
                    .system(systemPrompt)
                    .user(userPrompt)
                    .tools(toolbox.tools())
                    .call()
                    .content();
            return unwrap(answer, format);
        } catch (RuntimeException e) {
            throw new AiModelException(
                    "The assistant could not answer right now. Please try again in a moment.", e);
        }
    }

    private void persist(String conversationId, ChatRole role, String content, Long ticketId) {
        chatMessageRepository.save(AiChatMessage.builder()
                .conversationId(conversationId)
                .role(role)
                .content(content == null ? "" : content)
                .ticketId(ticketId)
                .build());
    }

    private String retrieveContext(String query, int topK) {
        List<Document> docs;
        try {
            docs = vectorStore.similaritySearch(SearchRequest.builder().query(query).topK(topK).build());
        } catch (RuntimeException e) {
            log.warn("Vector store lookup failed, answering without SOP context", e);
            return "SOP retrieval is temporarily unavailable.";
        }
        if (docs == null || docs.isEmpty()) {
            return "No SOP documents found.";
        }
        return docs.stream()
                .map(document -> "Source: " + document.getMetadata().getOrDefault("title", "Unknown")
                        + "\n" + document.getText())
                .collect(Collectors.joining("\n---\n"));
    }

    private static String unwrap(String answer, AnswerFormat format) {
        if (answer == null) {
            return "";
        }
        String trimmed = answer.strip();
        if (!trimmed.startsWith("```") || !trimmed.endsWith("```")) {
            return trimmed;
        }
        int firstLineEnd = trimmed.indexOf('\n');
        if (firstLineEnd < 0) {
            return trimmed;
        }
        String fenceTag = trimmed.substring(3, firstLineEnd).strip().toLowerCase(Locale.ROOT);
        if (!STRIPPABLE_FENCES.contains(fenceTag) && format != AnswerFormat.HTML) {
            return trimmed;
        }
        return trimmed.substring(firstLineEnd + 1, trimmed.length() - 3).strip();
    }
}
