package org.helpdesk.aiservice.controller;

import lombok.RequiredArgsConstructor;
import org.helpdesk.aiservice.dto.AiDtos.ChatRequest;
import org.helpdesk.aiservice.dto.AiDtos.ChatResponse;
import org.helpdesk.aiservice.dto.AiDtos.OperationsBriefingResponse;
import org.helpdesk.aiservice.dto.AiDtos.TicketAnalysisRequest;
import org.helpdesk.aiservice.dto.AiDtos.TicketAnalysisResponse;
import org.helpdesk.aiservice.entity.AiChatMessage;
import org.helpdesk.aiservice.enums.AnswerFormat;
import org.helpdesk.aiservice.service.AiAssistantService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
public class AiChatController {

    private final AiAssistantService aiService;

    @PostMapping("/chat")
    public ChatResponse chat(@RequestBody ChatRequest request) {
        return aiService.chat(request.conversationId(), request.question(), request.format());
    }

    @GetMapping("/chat/{conversationId}")
    public List<AiChatMessage> history(@PathVariable String conversationId) {
        return aiService.history(conversationId);
    }

    @PostMapping("/tickets/{ticketId}/analysis")
    public TicketAnalysisResponse analyzeTicket(
            @PathVariable Long ticketId,
            @RequestBody(required = false) TicketAnalysisRequest request) {
        return aiService.analyzeTicket(
                ticketId,
                request == null ? null : request.focus(),
                request == null ? null : request.format());
    }

    @GetMapping("/tickets/{ticketId}/analysis")
    public ResponseEntity<String> renderTicketAnalysis(
            @PathVariable Long ticketId,
            @RequestParam(required = false) String focus,
            @RequestParam(defaultValue = "HTML") AnswerFormat format) {
        TicketAnalysisResponse analysis = aiService.analyzeTicket(ticketId, focus, format);
        return ResponseEntity.ok()
                .contentType(analysis.format().mediaType())
                .body(analysis.analysis());
    }

    @PostMapping("/operations/briefing")
    public OperationsBriefingResponse briefing(
            @RequestParam(required = false) String focus,
            @RequestParam(defaultValue = "24") int staleThresholdHours,
            @RequestParam(defaultValue = "MARKDOWN") AnswerFormat format) {
        return aiService.operationsBriefing(focus, staleThresholdHours, format);
    }

    @GetMapping("/operations/briefing")
    public ResponseEntity<String> renderBriefing(
            @RequestParam(required = false) String focus,
            @RequestParam(defaultValue = "24") int staleThresholdHours,
            @RequestParam(defaultValue = "HTML") AnswerFormat format) {
        OperationsBriefingResponse briefing = aiService.operationsBriefing(focus, staleThresholdHours, format);
        return ResponseEntity.ok()
                .contentType(briefing.format().mediaType())
                .body(briefing.briefing());
    }
}
