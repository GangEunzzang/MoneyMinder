package com.moneyminder.domain.sharing.group.application.port.out;

import java.util.Optional;

public interface GuestTicketReader {

    Optional<Long> consume(String ticket);
}
