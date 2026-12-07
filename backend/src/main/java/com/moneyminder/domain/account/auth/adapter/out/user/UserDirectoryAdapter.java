package com.moneyminder.domain.account.auth.adapter.out.user;

import com.moneyminder.domain.account.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.SocialProfile;
import com.moneyminder.domain.account.auth.domain.type.LinkOutcome;
import com.moneyminder.domain.account.user.application.port.in.UserQuery;
import com.moneyminder.domain.account.user.application.port.in.UserUseCase;
import com.moneyminder.domain.account.user.application.port.in.dto.response.SocialRegistration;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;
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
    public SocialLogin registerSocial(SocialProfile profile, Long linkUserId) {
        String provider = profile.provider().name();

        if (linkUserId == null) {
            UserResult user = userUseCase.registerSocial(
                    profile.email(), profile.name(), provider, profile.providerId());

            return new SocialLogin(toAuthUser(user), LinkOutcome.NONE);
        }

        SocialRegistration registration = userUseCase.linkSocial(
                linkUserId, profile.email(), profile.name(), provider, profile.providerId());

        return new SocialLogin(toAuthUser(registration.user()), LinkOutcome.valueOf(registration.link().name()));
    }

    private AuthUser toAuthUser(UserResult user) {
        return new AuthUser(user.id(), user.email(), user.name(), user.role());
    }
}
