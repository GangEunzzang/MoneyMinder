package com.moneyminder.domain.auth.application.port.out;

public interface WithdrawnUserRepository {

    void save(Long userId);

    boolean exists(Long userId);
}
