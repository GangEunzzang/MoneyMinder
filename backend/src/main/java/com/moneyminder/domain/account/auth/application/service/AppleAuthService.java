package com.moneyminder.domain.account.auth.application.service;

import com.moneyminder.domain.account.auth.application.port.in.AppleAuthUseCase;
import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.application.port.in.dto.request.AppleAuthServiceWithdrawReq;
import com.moneyminder.domain.account.auth.application.port.out.AppleCredentialRepository;
import com.moneyminder.domain.account.auth.application.port.out.AppleIdentityVerifier;
import com.moneyminder.domain.account.auth.application.port.out.AppleTokenClient;
import com.moneyminder.domain.account.auth.domain.AppleIdentity;
import com.moneyminder.domain.account.auth.domain.AppleLogin;
import com.moneyminder.domain.account.auth.domain.AppleSignIn;
import com.moneyminder.domain.account.auth.domain.SocialLogin;
import com.moneyminder.domain.account.auth.domain.SocialProfile;
import com.moneyminder.domain.account.auth.domain.type.OAuthProvider;
import java.util.Optional;
import lombok.RequiredArgsConstructor;
import org.apache.commons.lang3.StringUtils;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@RequiredArgsConstructor
@Service
public class AppleAuthService implements AppleAuthUseCase {

    private final AppleIdentityVerifier identityVerifier;
    private final AppleTokenClient tokenClient;
    private final AppleCredentialRepository credentialRepository;
    private final AuthUseCase authUseCase;
    private final TokenService tokenService;

    @Override
    public AppleLogin signIn(AppleSignIn command) {
        AppleIdentity identity = identityVerifier.verify(command.identityToken(), command.rawNonce());

        SocialLogin login = authUseCase.loginSocial(new SocialProfile(identity.emailOrPlaceholder(),
                StringUtils.trimToNull(command.fullName()), OAuthProvider.APPLE, identity.subject()),
                command.linkTicket());

        Optional.ofNullable(command.authorizationCode())
                .filter(StringUtils::isNotBlank)
                .flatMap(tokenClient::exchange)
                .ifPresent(refreshToken -> credentialRepository.save(login.user().id(), refreshToken));

        return new AppleLogin(tokenService.generateToken(login.user()), login.link());
    }

    /**
     * 폐기는 되돌릴 수 없으므로 탈퇴가 커밋된 뒤에 부른다.
     */
    @Transactional
    @Override
    public void forget(AppleAuthServiceWithdrawReq request) {
        Optional<String> refreshToken = credentialRepository.findRefreshToken(request.userId());

        credentialRepository.deleteByUserId(request.userId());
        refreshToken.ifPresent(this::revokeAfterCommit);
    }

    private void revokeAfterCommit(String refreshToken) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            tokenClient.revoke(refreshToken);
            return;
        }

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                tokenClient.revoke(refreshToken);
            }
        });
    }
}
