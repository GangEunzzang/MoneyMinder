package com.moneyminder.domain.account.auth.adapter.in.web.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record GuestLoginReq(
        @NotBlank @Size(max = 64) String guestId,
        @NotBlank @Size(max = 128) String secret
) {

}
