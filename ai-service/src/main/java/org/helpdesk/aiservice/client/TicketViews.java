package org.helpdesk.aiservice.client;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public class TicketViews {

    public record TicketMessageView(
            Long id,
            String senderId,
            String senderRole,
            String content,
            LocalDateTime createdAt) {}

    public record TicketDetail(
            Long id,
            String subject,
            String description,
            String status,
            String priority,
            String category,
            String suggestedReply,
            String customerId,
            String assignedAgentId,
            List<TicketMessageView> messages,
            LocalDateTime createdAt,
            LocalDateTime updatedAt) {}

    public record TicketSummaryView(
            Long id,
            String subject,
            String status,
            String priority,
            String category,
            String customerId,
            String assignedAgentId,
            Boolean hasSuggestedReply,
            Integer messageCount,
            Long ageHours,
            LocalDateTime createdAt,
            LocalDateTime updatedAt) {}

    public record TicketPageView(
            List<TicketSummaryView> content,
            int page,
            int size,
            long totalElements,
            int totalPages,
            boolean hasNext) {}

    public record TicketOverviewView(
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
            List<TicketSummaryView> oldestUnresolved,
            LocalDateTime generatedAt) {}

    public record CustomerSummaryView(
            String customerId,
            long total,
            long unresolved,
            long solved,
            Map<String, Long> byCategory,
            LocalDateTime firstTicketAt,
            LocalDateTime lastTicketAt,
            List<TicketSummaryView> recentTickets) {}
}
