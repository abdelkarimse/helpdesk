package org.helpdesk.aiservice.entity;

import jakarta.persistence.*;
import lombok.*;
import org.helpdesk.aiservice.enums.ChatRole;

import java.time.LocalDateTime;

@Entity
@Table(name = "ai_chat_messages")
@Getter @Setter
@NoArgsConstructor @AllArgsConstructor
@Builder
public class AiChatMessage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "conversation_id", nullable = false, length = 64)
    private String conversationId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private ChatRole role;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "ticket_id")
    private Long ticketId;

    @Column(name = "user_id", length = 120)
    private String userId;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
