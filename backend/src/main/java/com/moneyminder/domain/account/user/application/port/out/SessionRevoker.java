package com.moneyminder.domain.account.user.application.port.out;

public interface SessionRevoker {

    void revokeAllOf(Long userId);
}
