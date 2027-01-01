package com.moneyminder.domain.sharing.group.adapter.out.auth;

import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.sharing.group.application.port.out.GuestTicketReader;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class GuestTicketReaderAdapter implements GuestTicketReader {

    private final AuthUseCase authUseCase;

    @Override
    public Optional<Long> consume(String ticket) {
        return authUseCase.consumeLinkTicket(ticket);
    }
}
