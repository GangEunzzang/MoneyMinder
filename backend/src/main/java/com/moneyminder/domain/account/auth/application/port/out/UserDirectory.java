package com.moneyminder.domain.account.auth.application.port.out;

import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import java.util.Optional;

public interface UserDirectory {

    AuthUser authenticate(String email, String rawPassword);

    Optional<AuthUser> findById(Long id);

    AuthUser registerSocial(String email, String name, OAuthProvider provider, String providerId);

    SocialLogin linkSocial(Long deviceUserId, String email, String name, OAuthProvider provider, String providerId);
}
