package org.helpdesk.aiservice.controller;

import java.util.Map;

import org.helpdesk.aiservice.exception.AiModelException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/**
 * Turns upstream model failures into a 503 the client can act on, instead of letting a
 * transport-level exception reach the servlet container as an opaque 500 plus stack trace.
 */
@RestControllerAdvice
public class AiExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(AiExceptionHandler.class);

    @ExceptionHandler(AiModelException.class)
    public ResponseEntity<Map<String, String>> handleAiModelFailure(AiModelException ex) {
        log.error("Model call failed: {}", ex.getMessage(), ex);
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
                .body(Map.of("error", "ai_unavailable", "message", ex.getMessage()));
    }
}
