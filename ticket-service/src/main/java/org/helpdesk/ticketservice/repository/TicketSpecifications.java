package org.helpdesk.ticketservice.repository;

import org.helpdesk.ticketservice.entity.Ticket;
import org.helpdesk.ticketservice.enums.TicketPriority;
import org.helpdesk.ticketservice.enums.TicketStatus;
import org.springframework.data.jpa.domain.Specification;

import java.time.LocalDateTime;

public final class TicketSpecifications {

    private TicketSpecifications() {
    }

    public static Specification<Ticket> keyword(String keyword) {
        if (keyword == null || keyword.isBlank()) {
            return Specification.unrestricted();
        }
        String pattern = "%" + keyword.trim().toLowerCase() + "%";
        return (root, query, cb) -> cb.or(
                cb.like(cb.lower(root.get("subject")), pattern),
                cb.like(cb.lower(root.get("description")), pattern),
                cb.like(cb.lower(cb.coalesce(root.get("category"), "")), pattern));
    }

    public static Specification<Ticket> status(TicketStatus status) {
        if (status == null) {
            return Specification.unrestricted();
        }
        return (root, query, cb) -> cb.equal(root.get("status"), status);
    }

    public static Specification<Ticket> priority(TicketPriority priority) {
        if (priority == null) {
            return Specification.unrestricted();
        }
        return (root, query, cb) -> cb.equal(root.get("priority"), priority);
    }

    public static Specification<Ticket> category(String category) {
        if (category == null || category.isBlank()) {
            return Specification.unrestricted();
        }
        return (root, query, cb) -> cb.equal(cb.lower(root.get("category")), category.trim().toLowerCase());
    }

    public static Specification<Ticket> customerId(String customerId) {
        if (customerId == null || customerId.isBlank()) {
            return Specification.unrestricted();
        }
        return (root, query, cb) -> cb.equal(root.get("customerId"), customerId.trim());
    }

    public static Specification<Ticket> assignedAgentId(String agentId) {
        if (agentId == null || agentId.isBlank()) {
            return Specification.unrestricted();
        }
        if ("unassigned".equalsIgnoreCase(agentId)) {
            return (root, query, cb) -> cb.isNull(root.get("assignedAgentId"));
        }
        return (root, query, cb) -> cb.equal(root.get("assignedAgentId"), agentId.trim());
    }

    public static Specification<Ticket> createdAfter(LocalDateTime from) {
        if (from == null) {
            return Specification.unrestricted();
        }
        return (root, query, cb) -> cb.greaterThanOrEqualTo(root.get("createdAt"), from);
    }

    public static Specification<Ticket> createdBefore(LocalDateTime to) {
        if (to == null) {
            return Specification.unrestricted();
        }
        return (root, query, cb) -> cb.lessThanOrEqualTo(root.get("createdAt"), to);
    }
}
