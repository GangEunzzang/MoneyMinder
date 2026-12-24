package com.moneyminder.domain.account.user.application.port.out;

public interface WelcomeMailer {

    /** 보내는 계정이 설정되지 않은 서버에서는 아무것도 하지 않는다. */
    void send(String email, String name);
}
