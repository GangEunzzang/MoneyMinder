package com.moneyminder.domain.user.application.port.out;

public interface SessionRevoker {

    void revokeAllOf(Long userId);
}
