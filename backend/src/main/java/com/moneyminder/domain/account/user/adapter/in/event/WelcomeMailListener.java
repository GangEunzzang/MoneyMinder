package com.moneyminder.domain.account.user.adapter.in.event;

import com.moneyminder.domain.account.user.application.port.in.UserQuery;
import com.moneyminder.domain.account.user.application.port.in.dto.response.UserResult;
import com.moneyminder.domain.account.user.domain.event.UserEvent;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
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
    private final UserQuery userQuery;
    private final String mailUsername;

    public WelcomeMailListener(JavaMailSender mailSender, UserQuery userQuery,
            @Value("${spring.mail.username:}") String mailUsername) {
        this.mailSender = mailSender;
        this.userQuery = userQuery;
        this.mailUsername = mailUsername;
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void on(UserEvent.Registered event) throws MessagingException, IOException {
        if (mailUsername.isBlank()) {
            return;
        }

        Optional<UserResult> user = userQuery.findById(event.userId());
        if (user.isEmpty()) {
            return;
        }

        MimeMessage message = mailSender.createMimeMessage();
        MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

        helper.setTo(user.get().email());
        helper.setSubject("[MoneyMinder] " + user.get().name() + "님, 회원가입을 축하드립니다 ;");

        helper.setText(readTemplate(), true);

        mailSender.send(message);
    }

    private String readTemplate() throws IOException {
        try (InputStream inputStream = new ClassPathResource(TEMPLATE_PATH).getInputStream()) {
            return new String(inputStream.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
