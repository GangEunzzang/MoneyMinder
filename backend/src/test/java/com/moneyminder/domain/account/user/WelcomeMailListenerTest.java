package com.moneyminder.domain.account.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.moneyminder.domain.account.user.adapter.in.event.WelcomeMailListener;
import com.moneyminder.domain.account.user.application.port.in.UserQuery;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;
import com.moneyminder.domain.account.user.domain.event.UserEvent;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.Properties;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSender;

class WelcomeMailListenerTest {

    private static final Long USER_ID = 7L;

    @DisplayName("가입 축하 메일은 클래스패스의 본문을 담아 회원의 지금 주소로 나간다.")
    @Test
    void whenUserRegistered_thenSendsTemplate() throws Exception {
        JavaMailSender mailSender = mock(JavaMailSender.class);
        UserQuery userQuery = mock(UserQuery.class);
        MimeMessage message = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(message);
        when(userQuery.findById(USER_ID))
                .thenReturn(Optional.of(new UserResult(USER_ID, "welcome@moneyminder.com", "테스터", "ROLE_USER")));

        new WelcomeMailListener(mailSender, userQuery, "sender@moneyminder.com").on(new UserEvent.Registered(USER_ID));

        ByteArrayOutputStream sent = new ByteArrayOutputStream();
        message.writeTo(sent);

        verify(mailSender).send(message);
        assertThat(message.getAllRecipients()[0]).hasToString("welcome@moneyminder.com");
        assertThat(message.getSubject()).contains("테스터");
        assertThat(sent.toString(StandardCharsets.UTF_8)).contains("text/html");
    }

    @DisplayName("보내는 계정이 설정되지 않았으면 회원을 읽지도 메일을 만들지도 않는다.")
    @Test
    void whenMailAccountUnset_thenSendsNothing() throws Exception {
        JavaMailSender mailSender = mock(JavaMailSender.class);
        UserQuery userQuery = mock(UserQuery.class);

        new WelcomeMailListener(mailSender, userQuery, "").on(new UserEvent.Registered(USER_ID));

        verifyNoInteractions(mailSender, userQuery);
    }

    @DisplayName("메일을 보내기 전에 탈퇴한 회원이면 보내지 않는다.")
    @Test
    void whenUserGone_thenSendsNothing() throws Exception {
        JavaMailSender mailSender = mock(JavaMailSender.class);
        UserQuery userQuery = mock(UserQuery.class);
        when(userQuery.findById(USER_ID)).thenReturn(Optional.empty());

        new WelcomeMailListener(mailSender, userQuery, "sender@moneyminder.com").on(new UserEvent.Registered(USER_ID));

        verifyNoInteractions(mailSender);
    }
}
