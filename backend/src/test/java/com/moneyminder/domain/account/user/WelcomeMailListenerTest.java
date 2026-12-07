package com.moneyminder.domain.account.user;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import com.moneyminder.domain.account.user.adapter.in.event.WelcomeMailListener;
import com.moneyminder.domain.account.user.domain.event.UserRegistered;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Properties;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mail.javamail.JavaMailSender;

class WelcomeMailListenerTest {

    @DisplayName("가입 축하 메일은 클래스패스의 본문을 담아 가입한 주소로 나간다.")
    @Test
    void whenUserRegistered_thenSendsTemplate() throws Exception {
        JavaMailSender mailSender = mock(JavaMailSender.class);
        MimeMessage message = new MimeMessage(Session.getInstance(new Properties()));
        when(mailSender.createMimeMessage()).thenReturn(message);

        new WelcomeMailListener(mailSender, "sender@moneyminder.com").on(new UserRegistered("welcome@moneyminder.com", "테스터"));

        ByteArrayOutputStream sent = new ByteArrayOutputStream();
        message.writeTo(sent);

        verify(mailSender).send(message);
        assertThat(message.getAllRecipients()[0]).hasToString("welcome@moneyminder.com");
        assertThat(sent.toString(StandardCharsets.UTF_8)).contains("text/html");
    }

    @DisplayName("보내는 계정이 설정되지 않았으면 메일을 만들지 않는다.")
    @Test
    void whenMailAccountUnset_thenSendsNothing() throws Exception {
        JavaMailSender mailSender = mock(JavaMailSender.class);

        new WelcomeMailListener(mailSender, "").on(new UserRegistered("welcome@moneyminder.com", "테스터"));

        verifyNoInteractions(mailSender);
    }
}
