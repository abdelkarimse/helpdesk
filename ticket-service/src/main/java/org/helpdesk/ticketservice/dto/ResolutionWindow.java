package org.helpdesk.ticketservice.dto;

import java.time.LocalDateTime;

public record ResolutionWindow(LocalDateTime createdAt, LocalDateTime updatedAt) {}
