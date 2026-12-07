package org.helpdesk.ticketservice.dto;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public record CustomerTicketSummary(
        String customerId,
        long total,
        long unresolved,
        long solved,
        Map<String, Long> byCategory,
        LocalDateTime firstTicketAt,
        LocalDateTime lastTicketAt,
        List<TicketSummary> recentTickets) {}
