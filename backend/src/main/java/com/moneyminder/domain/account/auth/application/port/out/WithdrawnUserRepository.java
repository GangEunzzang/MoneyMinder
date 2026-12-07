package com.moneyminder.domain.account.auth.application.port.out;

public interface WithdrawnUserRepository {

    void save(Long userId);

    boolean exists(Long userId);
}
