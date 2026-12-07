package org.helpdesk.aiservice.tool;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Map;

public final class ToolSupport {

    public static final DateTimeFormatter TIMESTAMP = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    private ToolSupport() {
    }

    public static String text(Object value) {
        if (value == null) {
            return "-";
        }
        String rendered = value instanceof LocalDateTime dateTime ? TIMESTAMP.format(dateTime) : value.toString();
        return rendered.isBlank() ? "-" : rendered;
    }

    public static String upper(String value) {
        return value == null || value.isBlank() ? null : value.trim().toUpperCase();
    }

    public static String trimmed(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    public static int clamp(Integer value, int min, int max, int fallback) {
        if (value == null) {
            return fallback;
        }
        return Math.clamp(value.intValue(), min, max);
    }

    public static String truncate(String value, int max) {
        if (value == null) {
            return "-";
        }
        String collapsed = value.replaceAll("\\s+", " ").trim();
        if (collapsed.isEmpty()) {
            return "-";
        }
        return collapsed.length() <= max ? collapsed : collapsed.substring(0, max) + "...";
    }

    public static void row(StringBuilder target, String label, Object value) {
        target.append("| ").append(label).append(" | ").append(text(value)).append(" |\n");
    }

    public static String countTable(String keyHeader, Map<String, Long> counts, long total) {
        if (counts == null || counts.isEmpty()) {
            return "_no data_\n";
        }
        StringBuilder table = new StringBuilder("| ").append(keyHeader).append(" | Count | Share |\n|---|---:|---:|\n");
        counts.forEach((key, count) -> {
            long value = count == null ? 0L : count;
            String share = total <= 0 ? "-" : Math.round(value * 100d / total) + "%";
            table.append("| ").append(key).append(" | ").append(value).append(" | ").append(share).append(" |\n");
        });
        return table.toString();
    }

    public static String rootMessage(Throwable throwable) {
        Throwable current = throwable;
        while (current.getCause() != null && current.getCause() != current) {
            current = current.getCause();
        }
        String message = current.getMessage();
        return message == null || message.isBlank() ? current.getClass().getSimpleName() : message;
    }
}
