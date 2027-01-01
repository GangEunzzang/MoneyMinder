package com.moneyminder.domain.account.user;

import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.application.port.out.WelcomeMailer;
import com.moneyminder.domain.account.user.application.service.WelcomeMailService;
import com.moneyminder.domain.account.user.domain.User;
import java.util.Optional;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class WelcomeMailServiceTest {

    private static final Long USER_ID = 7L;

    private final UserRepository userRepository = mock(UserRepository.class);
    private final WelcomeMailer welcomeMailer = mock(WelcomeMailer.class);
    private final WelcomeMailService service = new WelcomeMailService(userRepository, welcomeMailer);

    @DisplayName("이메일로 가입한 회원의 지금 주소로 보낸다.")
    @Test
    void whenRealAddress_thenSent() {
        회원("welcome@moneyminder.com");

        service.sendTo(USER_ID);

        verify(welcomeMailer).send("welcome@moneyminder.com", "테스터");
    }

    @DisplayName("받을 사람이 없는 기기 계정이나 이미 탈퇴한 회원에게는 보내지 않는다.")
    @Test
    void whenDeviceAccountOrGone_thenNothing() {
        회원("device-a@moneyminder.local");
        service.sendTo(USER_ID);

        when(userRepository.findById(USER_ID)).thenReturn(Optional.empty());
        service.sendTo(USER_ID);

        verifyNoInteractions(welcomeMailer);
    }

    private void 회원(String email) {
        when(userRepository.findById(USER_ID)).thenReturn(Optional.of(User.normalCreate(email, "테스터", "비밀번호")));
    }
}
