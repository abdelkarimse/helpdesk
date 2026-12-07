package org.helpdesk.ticketservice.dto;

import org.helpdesk.ticketservice.enums.TicketStatus;

public record StatusCount(TicketStatus status, Long count) {}
