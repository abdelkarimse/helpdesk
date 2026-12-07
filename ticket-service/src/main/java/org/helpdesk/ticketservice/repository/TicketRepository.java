package org.helpdesk.ticketservice.repository;

import org.helpdesk.ticketservice.dto.CategoryCount;
import org.helpdesk.ticketservice.dto.PriorityCount;
import org.helpdesk.ticketservice.dto.ResolutionWindow;
import org.helpdesk.ticketservice.dto.StatusCount;
import org.helpdesk.ticketservice.entity.Ticket;
import org.helpdesk.ticketservice.enums.TicketStatus;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

public interface TicketRepository extends JpaRepository<Ticket, Long>, JpaSpecificationExecutor<Ticket> {

    List<Ticket> findByCustomerIdOrderByCreatedAtDesc(String customerId);

    List<Ticket> findByStatusOrderByCreatedAtDesc(TicketStatus status);

    List<Ticket> findByOrderByCreatedAtDesc(Pageable pageable);

    List<Ticket> findByStatusInOrderByCreatedAtAsc(Collection<TicketStatus> statuses, Pageable pageable);

    List<Ticket> findByCustomerIdOrderByCreatedAtDesc(String customerId, Pageable pageable);

    long countByStatus(TicketStatus status);

    long countByAssignedAgentIdIsNull();

    long countByStatusNotAndCreatedAtBefore(TicketStatus status, LocalDateTime threshold);

    @Query("select new org.helpdesk.ticketservice.dto.StatusCount(t.status, count(t)) from Ticket t group by t.status")
    List<StatusCount> aggregateByStatus();

    @Query("select new org.helpdesk.ticketservice.dto.PriorityCount(t.priority, count(t)) from Ticket t group by t.priority")
    List<PriorityCount> aggregateByPriority();

    @Query("""
            select new org.helpdesk.ticketservice.dto.CategoryCount(coalesce(t.category, 'UNCATEGORIZED'), count(t))
            from Ticket t
            group by coalesce(t.category, 'UNCATEGORIZED')
            order by count(t) desc
            """)
    List<CategoryCount> aggregateByCategory();

    @Query("""
            select new org.helpdesk.ticketservice.dto.CategoryCount(coalesce(t.category, 'UNCATEGORIZED'), count(t))
            from Ticket t
            where t.customerId = :customerId
            group by coalesce(t.category, 'UNCATEGORIZED')
            order by count(t) desc
            """)
    List<CategoryCount> aggregateByCategoryForCustomer(@Param("customerId") String customerId);

    @Query("""
            select new org.helpdesk.ticketservice.dto.ResolutionWindow(t.createdAt, t.updatedAt)
            from Ticket t
            where t.status = :status
            """)
    List<ResolutionWindow> resolutionWindows(@Param("status") TicketStatus status);

    @Query("select count(t) from Ticket t where t.priority = org.helpdesk.ticketservice.enums.TicketPriority.HIGH and t.status <> :status")
    long countHighPriorityBacklog(@Param("status") TicketStatus status);
}
