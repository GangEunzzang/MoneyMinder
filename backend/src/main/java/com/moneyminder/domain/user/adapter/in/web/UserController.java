package com.moneyminder.domain.user.adapter.in.web;

import com.moneyminder.domain.user.adapter.in.web.dto.UserSignupReq;
import com.moneyminder.domain.user.application.port.in.UserUseCase;
import com.moneyminder.global.response.APIResponse;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RequestMapping("/api/v1/users")
@RestController
public class UserController {

    private final UserUseCase userUseCase;

    @PostMapping("/signup")
    public APIResponse signup(@Valid @RequestBody UserSignupReq signupReq) {
        userUseCase.signup(signupReq.toService());

        return DataResponse.empty();
    }
}
