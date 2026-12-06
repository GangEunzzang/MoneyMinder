package com.moneyminder.domain.auth.adapter.in.web.dto;

import jakarta.validation.constraints.NotBlank;

public record LoginCodeExchangeReq(
        @NotBlank
        String code
) {
}
