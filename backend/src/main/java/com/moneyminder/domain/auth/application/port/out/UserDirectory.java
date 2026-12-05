package com.moneyminder.domain.auth.application.port.out;

import com.moneyminder.domain.auth.domain.AuthUser;
import com.moneyminder.domain.auth.domain.type.OAuthProvider;
import java.util.Optional;

public interface UserDirectory {

    AuthUser authenticate(String email, String rawPassword);

    Optional<AuthUser> findById(Long id);

    Optional<AuthUser> findByEmail(String email);

    AuthUser registerSocial(String email, String name, OAuthProvider provider);
}
