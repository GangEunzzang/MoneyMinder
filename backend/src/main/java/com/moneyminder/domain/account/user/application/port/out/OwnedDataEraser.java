package com.moneyminder.domain.account.user.application.port.out;

public interface OwnedDataEraser {

    void eraseAllOf(Long userId);
}
