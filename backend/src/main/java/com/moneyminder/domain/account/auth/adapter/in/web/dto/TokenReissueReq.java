package com.moneyminder.domain.account.auth.adapter.in.web.dto;

import jakarta.validation.constraints.NotBlank;

public record TokenReissueReq(
        @NotBlank
        String refreshToken
) {
}
