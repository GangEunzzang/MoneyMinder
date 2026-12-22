package com.moneyminder.domain.account.auth.adapter.in.web;

import com.moneyminder.domain.account.auth.adapter.in.web.dto.AppleLoginReq;
import com.moneyminder.domain.account.auth.adapter.in.web.dto.AppleLoginRes;
import com.moneyminder.domain.account.auth.adapter.in.web.dto.LinkTicketRes;
import com.moneyminder.domain.account.auth.adapter.in.web.dto.LoginCodeExchangeReq;
import com.moneyminder.domain.account.auth.adapter.in.web.dto.LoginProvidersRes;
import com.moneyminder.domain.account.auth.adapter.in.web.dto.LoginReq;
import com.moneyminder.domain.account.auth.adapter.in.web.dto.LogoutReq;
import com.moneyminder.domain.account.auth.adapter.in.web.dto.TokenReissueReq;
import com.moneyminder.domain.account.auth.application.port.in.AppleAuthUseCase;
import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.application.port.in.LoginProviderQuery;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.APIResponse;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RestController
public class AuthController {

    private final AuthUseCase authUseCase;
    private final AppleAuthUseCase appleAuthUseCase;
    private final LoginProviderQuery loginProviderQuery;

    @GetMapping("/api/v1/auth/providers")
    public DataResponse<LoginProvidersRes> loginProviders() {
        return DataResponse.of(LoginProvidersRes.from(loginProviderQuery.findOpen()));
    }

    @PostMapping("/api/v1/users/login")
    public DataResponse<TokenInfo> login(@Valid @RequestBody LoginReq request) {
        return DataResponse.of(authUseCase.login(request.email(), request.password()));
    }

    @PostMapping("/api/v1/auth/reissue")
    public DataResponse<TokenInfo> reissueToken(@Valid @RequestBody TokenReissueReq request) {
        return DataResponse.of(authUseCase.reissueToken(request.refreshToken()));
    }

    @PostMapping("/api/v1/auth/exchange")
    public DataResponse<TokenInfo> exchangeLoginCode(@Valid @RequestBody LoginCodeExchangeReq request) {
        return DataResponse.of(authUseCase.exchangeLoginCode(request.code(), request.codeVerifier()));
    }

    @PostMapping("/api/v1/auth/apple")
    public DataResponse<AppleLoginRes> loginWithApple(@Valid @RequestBody AppleLoginReq request) {
        return DataResponse.of(AppleLoginRes.from(appleAuthUseCase.signIn(request.toCommand())));
    }

    @PostMapping("/api/v1/auth/link-ticket")
    public DataResponse<LinkTicketRes> issueLinkTicket(@CurrentUserId Long userId) {
        return DataResponse.of(LinkTicketRes.from(authUseCase.issueLinkTicket(userId)));
    }

    @PostMapping("/api/v1/auth/logout")
    public APIResponse logout(@CurrentUserId Long userId, @Valid @RequestBody LogoutReq request) {
        authUseCase.logout(userId, request.refreshToken());

        return DataResponse.empty();
    }
}
