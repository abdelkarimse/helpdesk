package org.helpdesk.document_service.messaging;

import lombok.RequiredArgsConstructor;
import org.helpdesk.document_service.config.RabbitMqConfig;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class DocumentEventPublisher {

    private final RabbitTemplate rabbitTemplate;

    public void publishDocumentUploaded(DocumentUploadedEvent event) {
        rabbitTemplate.convertAndSend(RabbitMqConfig.EXCHANGE, "document.uploaded", event);
    }

    public record DocumentUploadedEvent(
            Long documentId, String title, String fileName, String objectKey, String contentType) {}
}
