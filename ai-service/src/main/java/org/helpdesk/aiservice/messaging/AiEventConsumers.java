package org.helpdesk.aiservice.messaging;

import feign.FeignException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.helpdesk.aiservice.client.DocumentClient;
import org.helpdesk.aiservice.client.DocumentViews.UpdateIndexingStatusRequest;
import org.helpdesk.aiservice.config.RabbitMqConfig;
import org.helpdesk.aiservice.dto.AiDtos.*;
import org.helpdesk.aiservice.enums.IndexingStatus;
import org.helpdesk.aiservice.service.AiAssistantService;
import org.helpdesk.aiservice.tool.ToolSupport;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class AiEventConsumers {

    private final AiAssistantService aiService;
    private final RabbitTemplate rabbitTemplate;
    private final DocumentClient documentClient;

    @RabbitListener(queues = RabbitMqConfig.TICKET_CREATED_QUEUE)
    public void onTicketCreated(TicketCreatedEvent event) {
        log.info("Triaging ticket #{} in background", event.ticketId());
        try {
            TriageResult result = aiService.triageTicket(event.subject(), event.description());
            rabbitTemplate.convertAndSend(
                    RabbitMqConfig.EXCHANGE,
                    "ticket.triaged",
                    new TicketTriagedEvent(
                            event.ticketId(), result.category(), result.priority(), result.suggestedReply())
            );
        } catch (Exception e) {
            log.error("Triage failed for ticket #{}: {}", event.ticketId(), ToolSupport.rootMessage(e), e);
        }
    }

    @RabbitListener(queues = RabbitMqConfig.DOCUMENT_UPLOADED_QUEUE)
    public void onDocumentUploaded(DocumentUploadedEvent event) {
        log.info("Indexing SOP document #{} into Qdrant", event.documentId());
        try {
            int chunkCount = aiService.ingestDocument(
                    event.documentId(), event.title(), event.fileName(), event.objectKey(), event.contentType());
            log.info("Document #{} indexed into {} chunks", event.documentId(), chunkCount);
            reportIndexingStatus(event.documentId(), IndexingStatus.INDEXED, chunkCount, null);
        } catch (Exception e) {
            log.error("Indexing failed for document #{}", event.documentId(), e);
            reportIndexingStatus(event.documentId(), IndexingStatus.FAILED, null, ToolSupport.rootMessage(e));
        }
    }

    private void reportIndexingStatus(Long documentId, IndexingStatus status, Integer chunkCount, String error) {
        try {
            documentClient.updateIndexingStatus(
                    documentId, new UpdateIndexingStatusRequest(status, chunkCount, error));
        } catch (FeignException.NotFound e) {
            log.info("Document #{} was deleted while indexing; dropping the {} status report",
                    documentId, status);
        } catch (Exception e) {
            log.error("Could not report {} status of document #{} back to document-service: {}",
                    status, documentId, ToolSupport.rootMessage(e));
        }
    }
}
