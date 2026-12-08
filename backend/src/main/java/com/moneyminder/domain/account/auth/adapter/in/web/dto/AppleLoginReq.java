package com.moneyminder.domain.account.auth.adapter.in.web.dto;

import com.moneyminder.domain.account.auth.domain.AppleSignIn;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AppleLoginReq(
        @NotBlank
        String identityToken,
        String authorizationCode,
        @NotBlank
        String nonce,
        @Size(max = 50)
        String fullName,
        String linkTicket
) {

    public AppleSignIn toCommand() {
        return new AppleSignIn(identityToken, authorizationCode, nonce, fullName, linkTicket);
    }
}
