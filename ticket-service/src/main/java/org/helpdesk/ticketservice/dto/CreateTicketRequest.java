package org.helpdesk.ticketservice.dto;

public record CreateTicketRequest(
        String subject,
        String description,
        String category,
        String customerId
) {}
