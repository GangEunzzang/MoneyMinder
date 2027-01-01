package com.moneyminder.domain.account.user.application.port.in;

import com.moneyminder.domain.account.user.application.port.in.dto.request.UserServiceNicknameReq;
import com.moneyminder.domain.account.user.application.port.in.dto.request.UserServiceSignupReq;
import com.moneyminder.domain.account.user.application.port.in.dto.response.SocialLinkResult;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserNicknameResult;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;

public interface UserUseCase {

    void signup(UserServiceSignupReq request);

    UserResult registerSocial(String email, String name, String provider, String providerId);

    SocialLinkResult.Outcome previewSocialLink(Long deviceUserId, String email, String provider, String providerId);

    SocialLinkResult linkSocial(Long deviceUserId, String email, String name, String provider, String providerId);

    UserNicknameResult changeNickname(UserServiceNicknameReq request);
}
