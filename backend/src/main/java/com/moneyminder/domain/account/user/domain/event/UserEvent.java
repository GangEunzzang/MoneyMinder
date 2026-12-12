package com.moneyminder.domain.account.user.domain.event;

/**
 * 발행 기록(event_publication)에 그대로 저장되므로 개인정보를 담지 않는다. 받는 쪽이 식별자로 다시 읽는다.
 */
public sealed interface UserEvent {

    Long userId();

    record Registered(
            Long userId
    ) implements UserEvent {
    }

    record Withdrawn(
            Long userId
    ) implements UserEvent {
    }
}
