package com.moneyminder.domain.user.application.port.out;

public interface OwnedDataEraser {

    void eraseAllOf(Long userId);
}
