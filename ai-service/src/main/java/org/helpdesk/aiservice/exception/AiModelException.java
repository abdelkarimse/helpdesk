package org.helpdesk.aiservice.exception;

/**
 * Thrown when a call to the upstream model provider could not be completed.
 *
 * <p>Carries the original transport or provider failure as its cause so the real reason stays
 * in the logs, while callers get a message that is safe to show to a support agent.
 */
public class AiModelException extends RuntimeException {

    public AiModelException(String message, Throwable cause) {
        super(message, cause);
    }
}
