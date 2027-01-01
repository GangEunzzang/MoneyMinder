package com.moneyminder.domain.account.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.account.auth.application.port.in.AuthUseCase;
import com.moneyminder.domain.account.auth.domain.TokenInfo;
import com.moneyminder.domain.account.user.adapter.out.persistence.repository.UserJpaRepository;
import com.moneyminder.domain.account.user.application.port.in.UserWithdrawUseCase;
import com.moneyminder.domain.account.user.application.port.in.dto.request.UserServiceSignupReq;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;
import com.moneyminder.domain.account.user.application.port.out.UserRepository;
import com.moneyminder.domain.account.user.application.service.UserService;
import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;

@RecordApplicationEvents
@SpringBootTest
class UserServiceTest {

    private static final String EMAIL = "user-service-test@moneyminder.com";
    private static final String PASSWORD = "비밀번호";

    @Autowired
    private UserService userService;

    @Autowired
    private AuthUseCase authUseCase;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private UserJpaRepository userJpaRepository;

    @Autowired
    private ApplicationEvents events;

    @BeforeEach
    void setUp() {
        userJpaRepository.deleteAllInBatch();
    }

    private void 가입해둔다() {
        userService.signup(UserServiceSignupReq.builder()
                .email(EMAIL)
                .name("테스터")
                .password(PASSWORD)
                .build());
    }

    @Nested
    class 회원가입 {

        @DisplayName("가입하면 조회할 수 있다.")
        @Test
        void whenSignup_thenFindable() {
            가입해둔다();

            User saved = userRepository.findByEmail(EMAIL).orElseThrow();

            assertThat(saved.getName()).isEqualTo("테스터");
            assertThat(saved.isEmailVerified()).isFalse();
        }

        @DisplayName("이메일로 가입해도 소셜 가입처럼 가입 이벤트가 한 번 나간다.")
        @Test
        void whenSignup_thenUserRegisteredPublished() {
            가입해둔다();

            Long userId = userRepository.findByEmail(EMAIL).orElseThrow().getId();

            assertThat(events.stream(UserEvent.Registered.class))
                    .containsExactly(new UserEvent.Registered(userId));
        }

        @DisplayName("이미 가입한 이메일이면 가입 이벤트가 나가지 않는다.")
        @Test
        void whenSignupTwice_thenNoSecondEvent() {
            가입해둔다();

            assertThatThrownBy(() -> 가입해둔다()).isInstanceOf(BaseException.class);

            assertThat(events.stream(UserEvent.Registered.class)).hasSize(1);
        }

        @DisplayName("비밀번호는 평문으로 저장되지 않는다.")
        @Test
        void whenSignup_thenPasswordEncoded() {
            가입해둔다();

            User saved = userRepository.findByEmail(EMAIL).orElseThrow();

            assertThat(saved.getPassword()).isNotEqualTo(PASSWORD);
        }

        @DisplayName("비밀번호는 가입할 때 한 번만 해시되고, 다시 저장해도 바뀌지 않는다.")
        @Test
        void whenSavedAgain_thenPasswordHashUnchanged() {
            가입해둔다();
            User saved = userRepository.findByEmail(EMAIL).orElseThrow();
            String hashed = saved.getPassword();

            saved.changeNickname("새이름");
            userRepository.save(saved);

            User updated = userRepository.findByEmail(EMAIL).orElseThrow();

            assertThat(updated.getNickname()).isEqualTo("새이름");
            assertThat(updated.getPassword()).isEqualTo(hashed);
        }
    }

    @Nested
    class 로그인 {

        @DisplayName("맞는 비밀번호로 로그인하면 토큰을 준다.")
        @Test
        void whenValidCredentials_thenIssueToken() {
            가입해둔다();

            TokenInfo tokenInfo = authUseCase.login(EMAIL, PASSWORD);

            assertThat(tokenInfo.accessToken()).isNotBlank();
            assertThat(tokenInfo.refreshToken()).isNotBlank();
        }

        @DisplayName("회원 정보를 고친 뒤에도 같은 비밀번호로 로그인된다.")
        @Test
        void whenUserUpdated_thenStillLogin() {
            가입해둔다();
            User saved = userRepository.findByEmail(EMAIL).orElseThrow();
            saved.changeNickname("새이름");
            userRepository.save(saved);

            TokenInfo tokenInfo = authUseCase.login(EMAIL, PASSWORD);

            assertThat(tokenInfo.accessToken()).isNotBlank();
        }

        @DisplayName("비밀번호가 틀리면 로그인하지 못한다.")
        @Test
        void whenWrongPassword_thenThrow() {
            가입해둔다();

            assertThatThrownBy(() -> authUseCase.login(EMAIL, "틀린비밀번호"))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.INVALID_PASSWORD.getMessage());
        }

        @DisplayName("없는 계정으로는 로그인하지 못한다.")
        @Test
        void whenUnknownEmail_thenThrow() {
            assertThatThrownBy(() -> authUseCase.login("nobody@moneyminder.com", PASSWORD))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.USER_NOT_FOUND.getMessage());
        }
    }

    @Nested
    class 소셜_가입 {

        private static final String SOCIAL_EMAIL = "social@moneyminder.com";

        @Autowired
        private UserWithdrawUseCase userWithdrawUseCase;

        @DisplayName("같은 제공자 계정으로 다시 들어오면 같은 회원이고, 제공자 쪽 이메일이 바뀌어도 그렇다.")
        @Test
        void whenSameProviderAccount_thenSameUser() {
            UserResult first = userService.registerSocial(SOCIAL_EMAIL, "소셜", "google", "g-1");
            UserResult again = userService.registerSocial("changed@moneyminder.com", "소셜", "google", "g-1");

            assertThat(again.id()).isEqualTo(first.id());
            assertThat(again.email()).isEqualTo(SOCIAL_EMAIL);
            assertThat(events.stream(UserEvent.Registered.class)).hasSize(1);
        }

        @DisplayName("식별자를 받아 두기 전에 가입한 소셜 회원은 같은 제공자 · 같은 이메일로 들어올 때 한 번 묶인다.")
        @Test
        void whenLegacySocialRow_thenBoundOnce() {
            User legacy = userRepository.save(User.builder()
                    .email(SOCIAL_EMAIL).name("예전").socialType(SocialType.GOOGLE).isEmailVerified(true).build());

            UserResult bound = userService.registerSocial(SOCIAL_EMAIL, "예전", "google", "g-1");

            assertThat(bound.id()).isEqualTo(legacy.getId());
            assertThat(userRepository.getById(legacy.getId()).getProviderId()).isEqualTo("g-1");
            assertThatThrownBy(() -> userService.registerSocial(SOCIAL_EMAIL, "남", "google", "g-2"))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.EMAIL_REGISTERED_WITH_OTHER_LOGIN.getMessage());
        }

        @DisplayName("이메일로 가입한 계정이나 다른 제공자로 가입한 계정을 소셜 로그인이 넘겨받지 못한다.")
        @Test
        void whenEmailBelongsToOtherLogin_thenRejected() {
            가입해둔다();
            userService.registerSocial(SOCIAL_EMAIL, "소셜", "naver", "n-1");

            assertThatThrownBy(() -> userService.registerSocial(EMAIL, "남", "google", "g-9"))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.EMAIL_REGISTERED_WITH_OTHER_LOGIN.getMessage());
            assertThatThrownBy(() -> userService.registerSocial(SOCIAL_EMAIL, "남", "google", "g-9"))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.EMAIL_REGISTERED_WITH_OTHER_LOGIN.getMessage());
            assertThat(userRepository.findByEmail(EMAIL).orElseThrow().getProviderId()).isNull();
        }

        @DisplayName("제공자가 이메일이나 계정 식별자를 주지 않으면 가입시키지 않는다.")
        @Test
        void whenProfileIncomplete_thenRejected() {
            assertThatThrownBy(() -> userService.registerSocial(null, "소셜", "google", "g-1"))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.OAUTH2_PROFILE_INCOMPLETE.getMessage());
            assertThatThrownBy(() -> userService.registerSocial(SOCIAL_EMAIL, "소셜", "google", " "))
                    .isInstanceOf(BaseException.class)
                    .hasMessage(ResultCode.OAUTH2_PROFILE_INCOMPLETE.getMessage());
            assertThat(userRepository.findByEmail(SOCIAL_EMAIL)).isEmpty();
        }

        @DisplayName("탈퇴한 뒤 같은 제공자 계정으로 들어오면 새 회원으로 가입된다.")
        @Test
        void whenWithdrawnThenLoginAgain_thenNewUser() {
            UserResult first = userService.registerSocial(SOCIAL_EMAIL, "소셜", "google", "g-1");
            userWithdrawUseCase.withdraw(first.id());

            UserResult again = userService.registerSocial(SOCIAL_EMAIL, "소셜", "google", "g-1");

            assertThat(again.id()).isNotEqualTo(first.id());
            assertThat(userRepository.findById(first.id())).isEmpty();
        }
    }
}
