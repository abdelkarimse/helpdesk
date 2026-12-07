package org.helpdesk.ticketservice.messaging;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.helpdesk.ticketservice.config.RabbitMqConfig;
import org.helpdesk.ticketservice.dto.TicketEvents.TicketTriagedEvent;
import org.helpdesk.ticketservice.service.TicketService;
import org.springframework.amqp.rabbit.annotation.RabbitListener;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class TicketTriageListener {

    private final TicketService ticketService;

    @RabbitListener(queues = RabbitMqConfig.TICKET_TRIAGED_QUEUE)
    public void onTicketTriaged(TicketTriagedEvent event) {
        log.info("Received AI triage result for ticket #{}", event.ticketId());
        ticketService.applyAiTriage(event.ticketId(), event.category(), event.priority(), event.suggestedReply());
    }
}
