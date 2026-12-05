package com.moneyminder.domain.auth.adapter.out.user;

import com.moneyminder.domain.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.auth.domain.AuthUser;
import com.moneyminder.domain.auth.domain.type.OAuthProvider;
import com.moneyminder.domain.user.application.port.in.UserQuery;
import com.moneyminder.domain.user.application.port.in.UserUseCase;
import com.moneyminder.domain.user.application.port.in.dto.response.UserResult;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserDirectoryAdapter implements UserDirectory {

    private final UserQuery userQuery;
    private final UserUseCase userUseCase;

    @Override
    public AuthUser authenticate(String email, String rawPassword) {
        return toAuthUser(userQuery.authenticate(email, rawPassword));
    }

    @Override
    public Optional<AuthUser> findById(Long id) {
        return userQuery.findById(id).map(this::toAuthUser);
    }

    @Override
    public Optional<AuthUser> findByEmail(String email) {
        return userQuery.findByEmail(email).map(this::toAuthUser);
    }

    @Override
    public AuthUser registerSocial(String email, String name, OAuthProvider provider) {
        return toAuthUser(userUseCase.registerSocial(email, name, provider.name()));
    }

    private AuthUser toAuthUser(UserResult user) {
        return new AuthUser(user.id(), user.email(), user.name(), user.role());
    }
}
