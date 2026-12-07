package com.moneyminder.domain.account.user.application.port.in;

import com.moneyminder.domain.account.user.application.port.in.dto.request.UserServiceSignupReq;
import com.moneyminder.domain.account.user.application.port.in.dto.response.GuestRegistration;
import com.moneyminder.domain.account.user.application.port.in.dto.response.SocialRegistration;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;

public interface UserUseCase {

    void signup(UserServiceSignupReq request);

    GuestRegistration registerGuest();

    UserResult registerSocial(String email, String name, String provider, String providerId);

    /**
     * linkUserId 의 게스트 계정에 소셜 계정을 붙인다. 그 소셜 계정으로 이미 가입한 회원이 있으면 붙이지 않고 그 회원을 돌려준다.
     */
    SocialRegistration linkSocial(Long linkUserId, String email, String name, String provider, String providerId);
}
