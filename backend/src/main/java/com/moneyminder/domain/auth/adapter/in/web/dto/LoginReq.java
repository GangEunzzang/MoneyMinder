package com.moneyminder.domain.auth.adapter.in.web.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record LoginReq(
        @NotBlank
        @Email
        String email,

        @NotBlank
        String password
) {
}
