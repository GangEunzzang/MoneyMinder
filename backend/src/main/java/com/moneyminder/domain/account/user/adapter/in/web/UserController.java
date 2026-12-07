package com.moneyminder.domain.account.user.adapter.in.web;

import com.moneyminder.domain.account.user.adapter.in.web.dto.UserSignupReq;
import com.moneyminder.domain.account.user.application.port.in.UserQuery;
import com.moneyminder.domain.account.user.application.port.in.UserUseCase;
import com.moneyminder.domain.account.user.application.port.in.UserWithdrawUseCase;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserProfile;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import com.moneyminder.global.response.APIResponse;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RequestMapping("/api/v1/users")
@RestController
public class UserController {

    private final UserUseCase userUseCase;
    private final UserQuery userQuery;
    private final UserWithdrawUseCase userWithdrawUseCase;

    @PostMapping("/signup")
    public APIResponse signup(@Valid @RequestBody UserSignupReq signupReq) {
        userUseCase.signup(signupReq.toService());

        return DataResponse.empty();
    }

    @GetMapping("/me")
    public DataResponse<UserProfile> me(@CurrentUserId Long userId) {
        return DataResponse.of(userQuery.findProfile(userId)
                .orElseThrow(() -> new BaseException(ResultCode.USER_NOT_FOUND)));
    }

    @DeleteMapping("/me")
    public APIResponse withdraw(@CurrentUserId Long userId) {
        userWithdrawUseCase.withdraw(userId);

        return DataResponse.empty();
    }
}
