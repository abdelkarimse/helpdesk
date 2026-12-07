package org.helpdesk.ticketservice.service;

import lombok.RequiredArgsConstructor;
import org.helpdesk.ticketservice.dto.AssignTicketRequest;
import org.helpdesk.ticketservice.dto.CategoryCount;
import org.helpdesk.ticketservice.dto.CreateTicketRequest;
import org.helpdesk.ticketservice.dto.CustomerTicketSummary;
import org.helpdesk.ticketservice.dto.ReplyTicketRequest;
import org.helpdesk.ticketservice.dto.ResolutionWindow;
import org.helpdesk.ticketservice.dto.TicketEvents.TicketCreatedEvent;
import org.helpdesk.ticketservice.dto.TicketOverview;
import org.helpdesk.ticketservice.dto.TicketPageResponse;
import org.helpdesk.ticketservice.dto.TicketSummary;
import org.helpdesk.ticketservice.entity.Ticket;
import org.helpdesk.ticketservice.entity.TicketMessage;
import org.helpdesk.ticketservice.enums.TicketPriority;
import org.helpdesk.ticketservice.enums.TicketStatus;
import org.helpdesk.ticketservice.exception.TicketNotFoundException;
import org.helpdesk.ticketservice.messaging.TicketEventPublisher;
import org.helpdesk.ticketservice.repository.TicketRepository;
import org.helpdesk.ticketservice.repository.TicketSpecifications;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class TicketService {

    private static final int MAX_PAGE_SIZE = 100;
    private static final EnumSet<TicketStatus> UNRESOLVED =
            EnumSet.of(TicketStatus.OPEN, TicketStatus.IN_PROGRESS);

    private final TicketRepository ticketRepository;
    private final TicketEventPublisher eventPublisher;

    @Transactional
    public Ticket createTicket(CreateTicketRequest request) {
        Ticket ticket = Ticket.builder()
                .subject(request.subject())
                .description(request.description())
                .category(request.category())
                .customerId(request.customerId())
                .status(TicketStatus.OPEN)
                .priority(TicketPriority.MEDIUM)
                .build();

        Ticket saved = ticketRepository.save(ticket);
        eventPublisher.publishTicketCreated(
                new TicketCreatedEvent(saved.getId(), saved.getSubject(), saved.getDescription(), saved.getCustomerId())
        );
        return saved;
    }

    @Transactional(readOnly = true)
    public List<Ticket> getAllTickets() {
        return ticketRepository.findAll();
    }

    @Transactional(readOnly = true)
    public List<Ticket> getTicketsByCustomer(String customerId) {
        return ticketRepository.findByCustomerIdOrderByCreatedAtDesc(customerId);
    }

    @Transactional(readOnly = true)
    public Ticket getTicketById(Long id) {
        return ticketRepository.findById(id)
                .orElseThrow(() -> new TicketNotFoundException(id));
    }

    @Transactional(readOnly = true)
    public List<TicketMessage> getTicketMessages(Long id) {
        Ticket ticket = getTicketById(id);
        return ticket.getMessages().stream()
                .sorted(Comparator.comparing(
                        TicketMessage::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
    }

    @Transactional(readOnly = true)
    public TicketPageResponse search(
            String keyword,
            TicketStatus status,
            TicketPriority priority,
            String category,
            String customerId,
            String assignedAgentId,
            LocalDateTime createdAfter,
            LocalDateTime createdBefore,
            int page,
            int size) {

        Pageable pageable = PageRequest.of(
                Math.max(page, 0),
                Math.clamp(size, 1, MAX_PAGE_SIZE),
                Sort.by(Sort.Direction.DESC, "createdAt"));

        Specification<Ticket> specification = Specification.allOf(
                TicketSpecifications.keyword(keyword),
                TicketSpecifications.status(status),
                TicketSpecifications.priority(priority),
                TicketSpecifications.category(category),
                TicketSpecifications.customerId(customerId),
                TicketSpecifications.assignedAgentId(assignedAgentId),
                TicketSpecifications.createdAfter(createdAfter),
                TicketSpecifications.createdBefore(createdBefore));

        Page<TicketSummary> result = ticketRepository.findAll(specification, pageable).map(TicketSummary::from);
        return TicketPageResponse.from(result);
    }

    @Transactional(readOnly = true)
    public List<TicketSummary> getRecentTickets(int limit) {
        return ticketRepository
                .findByOrderByCreatedAtDesc(PageRequest.of(0, Math.clamp(limit, 1, MAX_PAGE_SIZE)))
                .stream()
                .map(TicketSummary::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public TicketOverview getOverview(int staleThresholdHours, int oldestLimit) {
        int staleHours = Math.clamp(staleThresholdHours, 1, 24 * 365);
        long total = ticketRepository.count();

        Map<String, Long> byStatus = new LinkedHashMap<>();
        for (TicketStatus status : TicketStatus.values()) {
            byStatus.put(status.name(), 0L);
        }
        ticketRepository.aggregateByStatus()
                .forEach(count -> byStatus.put(count.status().name(), count.count()));

        Map<String, Long> byPriority = new LinkedHashMap<>();
        for (TicketPriority priority : TicketPriority.values()) {
            byPriority.put(priority.name(), 0L);
        }
        ticketRepository.aggregateByPriority()
                .forEach(count -> byPriority.put(count.priority().name(), count.count()));

        Map<String, Long> byCategory = new LinkedHashMap<>();
        ticketRepository.aggregateByCategory()
                .forEach(count -> byCategory.put(count.category(), count.count()));

        long open = byStatus.getOrDefault(TicketStatus.OPEN.name(), 0L);
        long inProgress = byStatus.getOrDefault(TicketStatus.IN_PROGRESS.name(), 0L);
        long solved = byStatus.getOrDefault(TicketStatus.SOLVED.name(), 0L);

        List<TicketSummary> oldestUnresolved = ticketRepository
                .findByStatusInOrderByCreatedAtAsc(
                        UNRESOLVED, PageRequest.of(0, Math.clamp(oldestLimit, 1, 50)))
                .stream()
                .map(TicketSummary::from)
                .toList();

        return new TicketOverview(
                total,
                open,
                inProgress,
                solved,
                ticketRepository.countByAssignedAgentIdIsNull(),
                ticketRepository.countHighPriorityBacklog(TicketStatus.SOLVED),
                ticketRepository.countByStatusNotAndCreatedAtBefore(
                        TicketStatus.SOLVED, LocalDateTime.now().minusHours(staleHours)),
                staleHours,
                total == 0 ? 0d : round(solved * 100d / total),
                averageResolutionHours(),
                byStatus,
                byPriority,
                byCategory,
                oldestUnresolved,
                LocalDateTime.now());
    }

    @Transactional(readOnly = true)
    public CustomerTicketSummary getCustomerSummary(String customerId, int recentLimit) {
        List<Ticket> tickets = ticketRepository.findByCustomerIdOrderByCreatedAtDesc(customerId);

        Map<String, Long> byCategory = new LinkedHashMap<>();
        ticketRepository.aggregateByCategoryForCustomer(customerId)
                .forEach(count -> byCategory.put(count.category(), count.count()));

        long solved = tickets.stream().filter(ticket -> ticket.getStatus() == TicketStatus.SOLVED).count();
        LocalDateTime firstTicketAt = tickets.stream()
                .map(Ticket::getCreatedAt)
                .filter(java.util.Objects::nonNull)
                .min(Comparator.naturalOrder())
                .orElse(null);

        return new CustomerTicketSummary(
                customerId,
                tickets.size(),
                tickets.size() - solved,
                solved,
                byCategory,
                firstTicketAt,
                tickets.isEmpty() ? null : tickets.get(0).getCreatedAt(),
                tickets.stream().limit(Math.clamp(recentLimit, 1, 50)).map(TicketSummary::from).toList());
    }

    @Transactional
    public Ticket replyToTicket(Long ticketId, ReplyTicketRequest request) {
        Ticket ticket = getTicketById(ticketId);
        TicketMessage message = TicketMessage.builder()
                .ticket(ticket)
                .senderId(request.senderId())
                .senderRole(request.senderRole())
                .content(request.content())
                .build();
        ticket.getMessages().add(message);

        if (request.markSolved()) {
            ticket.setStatus(TicketStatus.SOLVED);
        } else if (ticket.getStatus() == TicketStatus.OPEN) {
            ticket.setStatus(TicketStatus.IN_PROGRESS);
        }
        return ticketRepository.save(ticket);
    }

    @Transactional
    public Ticket updateStatus(Long ticketId, TicketStatus status) {
        if (status == null) {
            throw new IllegalArgumentException("A target status is required");
        }
        Ticket ticket = getTicketById(ticketId);
        ticket.setStatus(status);
        return ticketRepository.save(ticket);
    }

    @Transactional
    public Ticket assign(Long ticketId, AssignTicketRequest request) {
        if (request == null || request.agentId() == null || request.agentId().isBlank()) {
            throw new IllegalArgumentException("An agent id is required");
        }
        Ticket ticket = getTicketById(ticketId);
        ticket.setAssignedAgentId(request.agentId().trim());
        if (ticket.getStatus() == TicketStatus.OPEN) {
            ticket.setStatus(TicketStatus.IN_PROGRESS);
        }
        return ticketRepository.save(ticket);
    }

    @Transactional
    public void applyAiTriage(Long ticketId, String category, String priority, String suggestedReply) {
        ticketRepository.findById(ticketId).ifPresent(ticket -> {
            if (category != null && !category.isBlank()) {
                ticket.setCategory(category);
            }
            if (priority != null) {
                try {
                    ticket.setPriority(TicketPriority.valueOf(priority.toUpperCase()));
                } catch (IllegalArgumentException ignored) {}
            }
            ticket.setSuggestedReply(suggestedReply);
            ticketRepository.save(ticket);
        });
    }

    private Double averageResolutionHours() {
        List<ResolutionWindow> windows = ticketRepository.resolutionWindows(TicketStatus.SOLVED);
        if (windows.isEmpty()) {
            return null;
        }
        double average = windows.stream()
                .filter(window -> window.createdAt() != null && window.updatedAt() != null)
                .mapToDouble(window -> Duration.between(window.createdAt(), window.updatedAt()).toMinutes() / 60d)
                .average()
                .orElse(0d);
        return round(average);
    }

    private static double round(double value) {
        return Math.round(value * 100d) / 100d;
    }
}
