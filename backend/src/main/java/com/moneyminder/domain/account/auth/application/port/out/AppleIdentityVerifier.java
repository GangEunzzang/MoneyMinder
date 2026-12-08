package com.moneyminder.domain.account.auth.application.port.out;

import com.moneyminder.domain.account.auth.domain.AppleIdentity;

public interface AppleIdentityVerifier {

    AppleIdentity verify(String identityToken, String rawNonce);
}
