package org.helpdesk.ticketservice.controller;

import lombok.RequiredArgsConstructor;
import org.helpdesk.ticketservice.dto.AssignTicketRequest;
import org.helpdesk.ticketservice.dto.CreateTicketRequest;
import org.helpdesk.ticketservice.dto.CustomerTicketSummary;
import org.helpdesk.ticketservice.dto.ReplyTicketRequest;
import org.helpdesk.ticketservice.dto.TicketOverview;
import org.helpdesk.ticketservice.dto.TicketPageResponse;
import org.helpdesk.ticketservice.dto.TicketSummary;
import org.helpdesk.ticketservice.dto.UpdateTicketStatusRequest;
import org.helpdesk.ticketservice.entity.Ticket;
import org.helpdesk.ticketservice.entity.TicketMessage;
import org.helpdesk.ticketservice.enums.TicketPriority;
import org.helpdesk.ticketservice.enums.TicketStatus;
import org.helpdesk.ticketservice.service.TicketService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

@RestController
@RequestMapping("/api/tickets")
@RequiredArgsConstructor
public class TicketController {

    private final TicketService ticketService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Ticket create(@RequestBody CreateTicketRequest request) {
        return ticketService.createTicket(request);
    }

    @GetMapping
    public List<Ticket> list(@RequestParam(required = false) String customerId) {
        if (customerId != null && !customerId.isBlank()) {
            return ticketService.getTicketsByCustomer(customerId);
        }
        return ticketService.getAllTickets();
    }

    @GetMapping("/{id:\\d+}")
    public Ticket getById(@PathVariable Long id) {
        return ticketService.getTicketById(id);
    }

    @GetMapping("/{id:\\d+}/messages")
    public List<TicketMessage> messages(@PathVariable Long id) {
        return ticketService.getTicketMessages(id);
    }

    @GetMapping("/search")
    public TicketPageResponse search(
            @RequestParam(required = false, name = "q") String keyword,
            @RequestParam(required = false) TicketStatus status,
            @RequestParam(required = false) TicketPriority priority,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String customerId,
            @RequestParam(required = false) String assignedAgentId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime createdAfter,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime createdBefore,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ticketService.search(
                keyword, status, priority, category, customerId, assignedAgentId,
                createdAfter, createdBefore, page, size);
    }

    @GetMapping("/recent")
    public List<TicketSummary> recent(@RequestParam(defaultValue = "10") int limit) {
        return ticketService.getRecentTickets(limit);
    }

    @GetMapping("/overview")
    public TicketOverview overview(
            @RequestParam(defaultValue = "24") int staleThresholdHours,
            @RequestParam(defaultValue = "5") int oldestLimit) {
        return ticketService.getOverview(staleThresholdHours, oldestLimit);
    }

    @GetMapping("/customers/{customerId}/summary")
    public CustomerTicketSummary customerSummary(
            @PathVariable String customerId,
            @RequestParam(defaultValue = "5") int recentLimit) {
        return ticketService.getCustomerSummary(customerId, recentLimit);
    }

    @PostMapping("/{id:\\d+}/reply")
    public Ticket reply(@PathVariable Long id, @RequestBody ReplyTicketRequest request) {
        return ticketService.replyToTicket(id, request);
    }

    @PutMapping("/{id:\\d+}/status")
    public Ticket updateStatus(@PathVariable Long id, @RequestBody UpdateTicketStatusRequest request) {
        return ticketService.updateStatus(id, request.status());
    }

    @PutMapping("/{id:\\d+}/assignee")
    public Ticket assign(@PathVariable Long id, @RequestBody AssignTicketRequest request) {
        return ticketService.assign(id, request);
    }
}
