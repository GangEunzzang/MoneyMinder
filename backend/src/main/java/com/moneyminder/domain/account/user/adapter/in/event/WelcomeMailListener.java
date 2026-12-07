package com.moneyminder.domain.account.user.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserRegistered;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

@Component
public class WelcomeMailListener {

    private static final String TEMPLATE_PATH = "static/join.html";

    private final JavaMailSender mailSender;
    private final String mailUsername;

    public WelcomeMailListener(JavaMailSender mailSender, @Value("${spring.mail.username:}") String mailUsername) {
        this.mailSender = mailSender;
        this.mailUsername = mailUsername;
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void on(UserRegistered event) throws MessagingException, IOException {
        if (mailUsername.isBlank() || event.email() == null || event.email().isBlank()) {
            return;
        }

        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

        helper.setTo(event.email());
        helper.setSubject("[MoneyMinder] " + event.name() + "님, 회원가입을 축하드립니다 ;");

        helper.setText(readTemplate(), true);

        mailSender.send(message);
    }

    private String readTemplate() throws IOException {
        try (InputStream inputStream = new ClassPathResource(TEMPLATE_PATH).getInputStream()) {
            return new String(inputStream.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
