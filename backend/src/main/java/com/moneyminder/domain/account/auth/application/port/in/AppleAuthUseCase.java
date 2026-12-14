package com.moneyminder.domain.account.auth.application.port.in;

import com.moneyminder.domain.account.auth.application.port.in.dto.request.AppleAuthServiceWithdrawReq;
import com.moneyminder.domain.account.auth.domain.AppleLogin;
import com.moneyminder.domain.account.auth.domain.AppleSignIn;

public interface AppleAuthUseCase {

    AppleLogin signIn(AppleSignIn command);

    void forget(AppleAuthServiceWithdrawReq request);
}
