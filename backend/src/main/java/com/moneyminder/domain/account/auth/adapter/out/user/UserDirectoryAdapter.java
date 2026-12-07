package com.moneyminder.domain.account.auth.adapter.out.user;

import com.moneyminder.domain.account.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.type.AccountLink;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import com.moneyminder.domain.account.user.application.port.in.UserQuery;
import com.moneyminder.domain.account.user.application.port.in.UserUseCase;
import com.moneyminder.domain.account.user.application.port.in.dto.response.SocialLinkResult;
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
    public AuthUser registerSocial(String email, String name, OAuthProvider provider, String providerId) {
        return toAuthUser(userUseCase.registerSocial(email, name, provider.name(), providerId));
    }

    @Override
    public SocialLogin linkSocial(Long deviceUserId, String email, String name, OAuthProvider provider,
            String providerId) {
        SocialLinkResult result = userUseCase.linkSocial(deviceUserId, email, name, provider.name(), providerId);

        return new SocialLogin(toAuthUser(result.user()), linkOf(result.outcome()));
    }

    private AccountLink linkOf(SocialLinkResult.Outcome outcome) {
        return switch (outcome) {
            case NOT_LINKED -> AccountLink.NONE;
            case LINKED -> AccountLink.LINKED;
            case EXISTING -> AccountLink.EXISTING;
        };
    }

    private AuthUser toAuthUser(UserResult user) {
        return new AuthUser(user.id(), user.email(), user.name(), user.role());
    }
}
