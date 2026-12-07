package org.helpdesk.aiservice.dto;

import org.helpdesk.aiservice.enums.AnswerFormat;

import java.time.LocalDateTime;

public class AiDtos {
    public record TicketCreatedEvent(Long ticketId, String subject, String description, String customerId) {}
    public record TicketTriagedEvent(Long ticketId, String category, String priority, String suggestedReply) {}
    public record DocumentUploadedEvent(
            Long documentId, String title, String fileName, String objectKey, String contentType) {}
    public record TriageResult(String category, String priority, String suggestedReply) {}
    public record ChatRequest(String conversationId, String question, AnswerFormat format) {}
    public record ChatResponse(
            String conversationId, String answer, AnswerFormat format, LocalDateTime generatedAt) {}
    public record TicketAnalysisRequest(String focus, AnswerFormat format) {}
    public record TicketAnalysisResponse(
            Long ticketId, String analysis, AnswerFormat format, LocalDateTime generatedAt) {}
    public record OperationsBriefingResponse(
            String briefing, AnswerFormat format, int staleThresholdHours, LocalDateTime generatedAt) {}
}
