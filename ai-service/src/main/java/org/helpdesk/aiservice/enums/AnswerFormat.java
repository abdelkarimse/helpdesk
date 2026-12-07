package org.helpdesk.aiservice.enums;

import org.springframework.http.MediaType;

public enum AnswerFormat {

    MARKDOWN(MediaType.valueOf("text/markdown;charset=UTF-8")),
    HTML(MediaType.valueOf("text/html;charset=UTF-8")),
    PLAIN(MediaType.valueOf("text/plain;charset=UTF-8"));

    private final MediaType mediaType;

    AnswerFormat(MediaType mediaType) {
        this.mediaType = mediaType;
    }

    public MediaType mediaType() {
        return mediaType;
    }

    public static AnswerFormat resolve(AnswerFormat requested) {
        return requested == null ? MARKDOWN : requested;
    }
}
