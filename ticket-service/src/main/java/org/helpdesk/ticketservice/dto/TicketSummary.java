package org.helpdesk.ticketservice.dto;

import org.helpdesk.ticketservice.entity.Ticket;
import org.helpdesk.ticketservice.enums.TicketPriority;
import org.helpdesk.ticketservice.enums.TicketStatus;

import java.time.Duration;
import java.time.LocalDateTime;

public record TicketSummary(
        Long id,
        String subject,
        TicketStatus status,
        TicketPriority priority,
        String category,
        String customerId,
        String assignedAgentId,
        boolean hasSuggestedReply,
        int messageCount,
        long ageHours,
        LocalDateTime createdAt,
        LocalDateTime updatedAt) {

    public static TicketSummary from(Ticket ticket) {
        LocalDateTime createdAt = ticket.getCreatedAt();
        return new TicketSummary(
                ticket.getId(),
                ticket.getSubject(),
                ticket.getStatus(),
                ticket.getPriority(),
                ticket.getCategory(),
                ticket.getCustomerId(),
                ticket.getAssignedAgentId(),
                ticket.getSuggestedReply() != null && !ticket.getSuggestedReply().isBlank(),
                ticket.getMessages() == null ? 0 : ticket.getMessages().size(),
                createdAt == null ? 0L : Duration.between(createdAt, LocalDateTime.now()).toHours(),
                createdAt,
                ticket.getUpdatedAt());
    }
}
