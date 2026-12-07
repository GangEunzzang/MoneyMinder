package com.moneyminder.domain.account.auth.application.port.out;

import java.util.Optional;

public interface LoginCodeRepository {

    void save(String code, Long userId);

    Optional<Long> consume(String code);
}
