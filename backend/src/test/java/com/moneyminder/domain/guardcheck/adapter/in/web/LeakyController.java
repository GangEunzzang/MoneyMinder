package com.moneyminder.domain.guardcheck.adapter.in.web;

import org.springframework.mail.MailSender;
import org.springframework.transaction.annotation.Transactional;

public class LeakyController {

    private MailSender mailSender;

    @Transactional
    public void handle() {
        mailSender.send();
    }
}
