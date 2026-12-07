package com.moneyminder.domain.account.user.application.port.in.dto.request;

import com.moneyminder.domain.account.user.domain.User;
import lombok.Builder;

@Builder
public record UserServiceSignupReq(
        String email,
        String password,
        String name
) {

    public User toDomain(String hashedPassword) {
        return User.normalCreate(email, name, hashedPassword);
    }
}
