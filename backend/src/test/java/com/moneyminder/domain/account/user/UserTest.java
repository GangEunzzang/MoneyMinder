package com.moneyminder.domain.account.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.moneyminder.domain.account.user.domain.User;
import com.moneyminder.domain.account.user.domain.type.SocialType;
import com.moneyminder.domain.account.user.domain.type.UserRole;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;
import java.util.function.BiPredicate;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

class UserTest {

    /** 대조 방식은 바깥이 정한다. 테스트에서는 평문 비교로 충분하다. */
    private static final BiPredicate<String, String> 평문대조 = String::equals;

    @Nested
    class 가입 {

        @DisplayName("일반 가입은 이메일 인증이 아직 되지 않은 상태로 시작한다.")
        @Test
        void whenNormalSignup_thenEmailNotVerified() {
            User user = User.normalCreate("test@moneyminder.com", "테스터", "비밀번호");

            assertThat(user.isEmailVerified()).isFalse();
            assertThat(user.isSocial()).isFalse();
            assertThat(user.getUserRole()).isEqualTo(UserRole.USER);
        }

        @DisplayName("소셜 가입은 이메일이 이미 확인된 것으로 본다.")
        @Test
        void whenSocialSignup_thenEmailVerified() {
            User user = User.socialCreate("test@moneyminder.com", "테스터", SocialType.GOOGLE, "provider-id");

            assertThat(user.isEmailVerified()).isTrue();
            assertThat(user.isSocial()).isTrue();
            assertThat(user.getPassword()).isNull();
        }

        @DisplayName("이메일이나 이름이 비면 만들 수 없다.")
        @Test
        void whenBlankEmailOrName_thenThrow() {
            assertThatThrownBy(() -> User.normalCreate("", "테스터", "비밀번호"))
                    .isInstanceOf(IllegalArgumentException.class);
            assertThatThrownBy(() -> User.normalCreate("test@moneyminder.com", "", "비밀번호"))
                    .isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Nested
    class 비밀번호 {

        @DisplayName("맞는 비밀번호는 통과한다.")
        @Test
        void whenPasswordMatches_thenPass() {
            User user = User.normalCreate("test@moneyminder.com", "테스터", "비밀번호");

            assertThatCode(() -> user.validatePassword("비밀번호", 평문대조)).doesNotThrowAnyException();
        }

        @DisplayName("틀린 비밀번호는 막는다.")
        @Test
        void whenPasswordDiffers_thenThrow() {
            User user = User.normalCreate("test@moneyminder.com", "테스터", "비밀번호");

            assertThatThrownBy(() -> user.validatePassword("다른비밀번호", 평문대조))
                    .isInstanceOf(BaseException.class);
        }

        @DisplayName("소셜 가입자는 비밀번호가 없어 어떤 입력으로도 통과하지 않는다.")
        @Test
        void whenSocialUser_thenNeverPass() {
            User user = User.socialCreate("test@moneyminder.com", "테스터", SocialType.KAKAO, "provider-id");

            assertThatThrownBy(() -> user.validatePassword("아무거나", 평문대조))
                    .isInstanceOf(BaseException.class);
            assertThatThrownBy(() -> user.validatePassword(null, 평문대조))
                    .isInstanceOf(BaseException.class);
        }

        @DisplayName("비밀번호를 바꾸면 새 비밀번호로 통과한다.")
        @Test
        void whenPasswordChanged_thenNewOnePasses() {
            User user = User.normalCreate("test@moneyminder.com", "테스터", "비밀번호");

            user.changePassword("새비밀번호");

            assertThatCode(() -> user.validatePassword("새비밀번호", 평문대조)).doesNotThrowAnyException();
            assertThatThrownBy(() -> user.validatePassword("비밀번호", 평문대조)).isInstanceOf(BaseException.class);
        }
    }

    @Nested
    class 상태변경 {

        @DisplayName("이메일 인증을 마치면 인증 상태가 된다.")
        @Test
        void whenVerifyEmail_thenVerified() {
            User user = User.normalCreate("test@moneyminder.com", "테스터", "비밀번호");

            user.verifyEmail();

            assertThat(user.isEmailVerified()).isTrue();
        }

        @DisplayName("빈 이름으로는 바꿀 수 없다.")
        @Test
        void whenBlankName_thenThrow() {
            User user = User.normalCreate("test@moneyminder.com", "테스터", "비밀번호");

            assertThatThrownBy(() -> user.changeName("")).isInstanceOf(IllegalArgumentException.class);
        }

        @DisplayName("닉네임은 앞뒤 공백을 떼고 1자에서 20자까지 정할 수 있다.")
        @Test
        void whenChangeNickname_thenTrimmedWithinLimit() {
            User user = User.normalCreate("test@moneyminder.com", "테스터", "비밀번호");

            user.changeNickname("  지민  ");

            assertThat(user.getNickname()).isEqualTo("지민");
            for (String invalid : new String[]{null, "   ", "가".repeat(User.MAX_NICKNAME_LENGTH + 1)}) {
                assertThatThrownBy(() -> user.changeNickname(invalid))
                        .isInstanceOf(BaseException.class)
                        .extracting("resultCode").isEqualTo(ResultCode.USER_NICKNAME_LENGTH);
            }
            assertThat(user.getNickname()).isEqualTo("지민");
        }
    }

    @Nested
    class 기기_계정_전환 {

        @DisplayName("기기 계정은 식별자는 그대로 두고 소셜 계정으로 바뀐다.")
        @Test
        void whenDeviceAccount_thenConvertedInPlace() {
            User device = User.builder().id(3L).email("device-a@moneyminder.local").name("내 기기")
                    .password("hashed").socialType(SocialType.NORMAL).build();

            device.convertToSocial("me@moneyminder.com", "나", SocialType.KAKAO, "k-1");

            assertThat(device.getId()).isEqualTo(3L);
            assertThat(device.getEmail()).isEqualTo("me@moneyminder.com");
            assertThat(device.getSocialType()).isEqualTo(SocialType.KAKAO);
            assertThat(device.getProviderId()).isEqualTo("k-1");
            assertThat(device.isEmailVerified()).isTrue();
            assertThat(device.getPassword()).isNull();
            assertThat(device.isDeviceAccount()).isFalse();
        }

        @DisplayName("기기 계정이 아니면 소셜 계정으로 바꾸지 못한다.")
        @Test
        void whenNotDeviceAccount_thenRejected() {
            User normal = User.normalCreate("test@moneyminder.com", "테스터", "비밀번호");
            User social = User.socialCreate("x@moneyminder.local", "소셜", SocialType.GOOGLE, "g-1");

            assertThat(normal.isDeviceAccount()).isFalse();
            assertThat(social.isDeviceAccount()).isFalse();
            assertThatThrownBy(() -> normal.convertToSocial("a@moneyminder.com", "a", SocialType.GOOGLE, "g-2"))
                    .isInstanceOf(BaseException.class);
            assertThatThrownBy(() -> social.convertToSocial("a@moneyminder.com", "a", SocialType.NAVER, "n-1"))
                    .isInstanceOf(BaseException.class);
        }
    }
}
