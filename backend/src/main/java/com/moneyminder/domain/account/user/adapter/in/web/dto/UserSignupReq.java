package com.moneyminder.domain.account.user.adapter.in.web.dto;

import com.moneyminder.domain.account.user.application.port.in.dto.request.UserServiceSignupReq;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;

public record UserSignupReq(

        @NotBlank
        @Email
        String email,

        @NotBlank
        String name,

        @NotBlank
        String password
) {

    public UserServiceSignupReq toService() {
        return UserServiceSignupReq.builder()
                .email(email)
                .name(name)
                .password(password)
                .build();
    }
}
