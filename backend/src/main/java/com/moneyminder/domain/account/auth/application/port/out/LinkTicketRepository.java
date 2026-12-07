package com.moneyminder.domain.account.auth.application.port.out;

import java.util.Optional;

public interface LinkTicketRepository {

    void save(String ticket, Long userId);

    Optional<Long> consume(String ticket);
}
