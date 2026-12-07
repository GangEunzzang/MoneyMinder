package com.moneyminder.domain.account.auth.adapter.in.web;

import com.moneyminder.domain.account.auth.adapter.in.web.dto.GuestLoginReq;
import com.moneyminder.domain.account.auth.adapter.in.web.dto.LinkTicketRes;
import com.moneyminder.domain.account.auth.adapter.in.web.dto.LoginCodeExchangeReq;
import com.moneyminder.domain.account.auth.adapter.in.web.dto.LoginReq;
import com.moneyminder.domain.account.auth.adapter.in.web.dto.LogoutReq;
import com.moneyminder.domain.account.auth.adapter.in.web.dto.TokenReissueReq;
import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.domain.GuestStart;
import com.moneyminder.domain.account.auth.domain.LoginResult;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.APIResponse;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RestController
public class AuthController {

    private final AuthUseCase authUseCase;

    @PostMapping("/api/v1/users/login")
    public DataResponse<TokenInfo> login(@Valid @RequestBody LoginReq request) {
        return DataResponse.of(authUseCase.login(request.email(), request.password()));
    }

    @PostMapping("/api/v1/auth/guest")
    public DataResponse<GuestStart> startGuest() {
        return DataResponse.of(authUseCase.startGuest());
    }

    @PostMapping("/api/v1/auth/guest/login")
    public DataResponse<TokenInfo> loginGuest(@Valid @RequestBody GuestLoginReq request) {
        return DataResponse.of(authUseCase.loginGuest(request.guestId(), request.secret()));
    }

    @PostMapping("/api/v1/auth/reissue")
    public DataResponse<TokenInfo> reissueToken(@Valid @RequestBody TokenReissueReq request) {
        return DataResponse.of(authUseCase.reissueToken(request.refreshToken()));
    }

    @PostMapping("/api/v1/auth/exchange")
    public DataResponse<LoginResult> exchangeLoginCode(@Valid @RequestBody LoginCodeExchangeReq request) {
        return DataResponse.of(authUseCase.exchangeLoginCode(request.code(), request.codeVerifier()));
    }

    @PostMapping("/api/v1/auth/link-ticket")
    public DataResponse<LinkTicketRes> issueLinkTicket(@CurrentUserId Long userId) {
        return DataResponse.of(new LinkTicketRes(authUseCase.issueLinkTicket(userId)));
    }

    @PostMapping("/api/v1/auth/logout")
    public APIResponse logout(@CurrentUserId Long userId, @Valid @RequestBody LogoutReq request) {
        authUseCase.logout(userId, request.refreshToken());

        return DataResponse.empty();
    }
}
