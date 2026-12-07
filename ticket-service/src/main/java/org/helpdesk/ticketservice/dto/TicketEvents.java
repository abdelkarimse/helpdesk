package org.helpdesk.ticketservice.dto;

public class TicketEvents {
    public record TicketCreatedEvent(Long ticketId, String subject, String description, String customerId) {}
    public record TicketTriagedEvent(Long ticketId, String category, String priority, String suggestedReply) {}
}
