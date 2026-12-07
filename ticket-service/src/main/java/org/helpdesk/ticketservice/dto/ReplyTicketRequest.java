package org.helpdesk.ticketservice.dto;

public record ReplyTicketRequest(
        String senderId,
        String senderRole,
        String content,
        boolean markSolved
) {}
