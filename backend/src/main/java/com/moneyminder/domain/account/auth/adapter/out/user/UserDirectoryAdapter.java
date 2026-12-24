package com.moneyminder.domain.account.auth.adapter.out.user;

import com.moneyminder.domain.account.auth.application.port.out.UserDirectory;
import com.moneyminder.domain.account.auth.domain.AuthUser;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.SocialProfile;
import com.moneyminder.domain.account.auth.domain.type.AccountLink;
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
    public AuthUser registerSocial(SocialProfile profile) {
        return toAuthUser(userUseCase.registerSocial(
                profile.email(), profile.name(), profile.provider().name(), profile.providerId()));
    }

    @Override
    public AccountLink previewLink(Long deviceUserId, SocialProfile profile) {
        return linkOf(userUseCase.previewSocialLink(
                deviceUserId, profile.email(), profile.provider().name(), profile.providerId()));
    }

    @Override
    public SocialLogin linkSocial(Long deviceUserId, SocialProfile profile) {
        SocialLinkResult result = userUseCase.linkSocial(deviceUserId, profile.email(), profile.name(),
                profile.provider().name(), profile.providerId());

        return SocialLogin.of(toAuthUser(result.user()), linkOf(result.outcome()));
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
