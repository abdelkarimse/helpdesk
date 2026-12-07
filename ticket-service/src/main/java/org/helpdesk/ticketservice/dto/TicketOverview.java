package org.helpdesk.ticketservice.dto;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public record TicketOverview(
        long total,
        long open,
        long inProgress,
        long solved,
        long unassigned,
        long highPriorityBacklog,
        long staleBacklog,
        int staleThresholdHours,
        double resolutionRate,
        Double averageResolutionHours,
        Map<String, Long> byStatus,
        Map<String, Long> byPriority,
        Map<String, Long> byCategory,
        List<TicketSummary> oldestUnresolved,
        LocalDateTime generatedAt) {}
