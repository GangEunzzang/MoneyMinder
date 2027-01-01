package com.moneyminder.domain.account.user.adapter.out.mail;

import com.moneyminder.domain.account.user.application.port.out.WelcomeMailer;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mail.MailPreparationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

@Component
public class SmtpWelcomeMailer implements WelcomeMailer {

    private static final String TEMPLATE_PATH = "static/join.html";

    private final JavaMailSender mailSender;
    private final String mailUsername;

    public SmtpWelcomeMailer(JavaMailSender mailSender, @Value("${spring.mail.username:}") String mailUsername) {
        this.mailSender = mailSender;
        this.mailUsername = mailUsername;
    }

    @Override
    public void send(String email, String name) {
        if (mailUsername.isBlank()) {
            return;
        }

        mailSender.send(messageTo(email, name));
    }

    private MimeMessage messageTo(String email, String name) {
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");
            helper.setTo(email);
            helper.setSubject("[MoneyMinder] " + name + "님, 회원가입을 축하드립니다 ;");
            helper.setText(readTemplate(), true);

            return message;
        } catch (MessagingException | IOException e) {
            throw new MailPreparationException(e);
        }
    }

    private String readTemplate() throws IOException {
        try (InputStream inputStream = new ClassPathResource(TEMPLATE_PATH).getInputStream()) {
            return new String(inputStream.readAllBytes(), StandardCharsets.UTF_8);
        }
    }
}
