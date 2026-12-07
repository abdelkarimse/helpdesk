package org.helpdesk.ticketservice.messaging;

import lombok.RequiredArgsConstructor;
import org.helpdesk.ticketservice.config.RabbitMqConfig;
import org.helpdesk.ticketservice.dto.TicketEvents.TicketCreatedEvent;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class TicketEventPublisher {

    private final RabbitTemplate rabbitTemplate;

    public void publishTicketCreated(TicketCreatedEvent event) {
        rabbitTemplate.convertAndSend(RabbitMqConfig.EXCHANGE, "ticket.created", event);
    }
}
