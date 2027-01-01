package com.moneyminder.global.event;

import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.annotation.Primary;
import org.springframework.modulith.events.core.EventPublicationRepository;
import org.springframework.modulith.events.core.EventSerializer;
import org.springframework.modulith.events.core.PublicationTargetIdentifier;
import org.springframework.modulith.events.core.TargetEventPublication;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Modulith 의 완료 표시는 끝나지 않은 발행 기록을 통째로 훑어 잠가, 동시에 이벤트를 내는 트랜잭션끼리 교착된다.
 * 잠그지 않고 찾은 행만 고친다.
 */
@Primary
@Component
public class RowLockingEventPublicationRepository implements EventPublicationRepository {

    private final EventPublicationRepository delegate;
    private final EventSerializer serializer;
    private final EntityManager entityManager;

    public RowLockingEventPublicationRepository(
            @Qualifier("jpaEventPublicationRepository") EventPublicationRepository delegate,
            EventSerializer serializer, EntityManager entityManager) {
        this.delegate = delegate;
        this.serializer = serializer;
        this.entityManager = entityManager;
    }

    @Override
    @Transactional
    public void markCompleted(Object event, PublicationTargetIdentifier identifier, Instant completionDate) {
        List<UUID> ids = entityManager.createQuery("""
                        select p.id from JpaEventPublication p
                        where p.serializedEvent = :event and p.listenerId = :listenerId and p.completionDate is null
                        """, UUID.class)
                .setParameter("event", serializer.serialize(event).toString())
                .setParameter("listenerId", identifier.getValue())
                .getResultList();

        ids.forEach(id -> entityManager.createQuery(
                        "update JpaEventPublication p set p.completionDate = :completionDate where p.id = :id")
                .setParameter("completionDate", completionDate)
                .setParameter("id", id)
                .executeUpdate());
    }

    @Override
    public TargetEventPublication create(TargetEventPublication publication) {
        return delegate.create(publication);
    }

    @Override
    public List<TargetEventPublication> findIncompletePublications() {
        return delegate.findIncompletePublications();
    }

    @Override
    public List<TargetEventPublication> findIncompletePublicationsPublishedBefore(Instant instant) {
        return delegate.findIncompletePublicationsPublishedBefore(instant);
    }

    @Override
    public Optional<TargetEventPublication> findIncompletePublicationsByEventAndTargetIdentifier(Object event,
            PublicationTargetIdentifier targetIdentifier) {
        return delegate.findIncompletePublicationsByEventAndTargetIdentifier(event, targetIdentifier);
    }

    @Override
    public List<TargetEventPublication> findCompletedPublications() {
        return delegate.findCompletedPublications();
    }

    @Override
    public void deletePublications(List<UUID> identifiers) {
        delegate.deletePublications(identifiers);
    }

    @Override
    public void deleteCompletedPublications() {
        delegate.deleteCompletedPublications();
    }

    @Override
    public void deleteCompletedPublicationsBefore(Instant instant) {
        delegate.deleteCompletedPublicationsBefore(instant);
    }
}
