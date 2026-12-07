package org.helpdesk.ticketservice.dto;

import org.springframework.data.domain.Page;

import java.util.List;

public record TicketPageResponse(
        List<TicketSummary> content,
        int page,
        int size,
        long totalElements,
        int totalPages,
        boolean hasNext) {

    public static TicketPageResponse from(Page<TicketSummary> page) {
        return new TicketPageResponse(
                page.getContent(),
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages(),
                page.hasNext());
    }
}
