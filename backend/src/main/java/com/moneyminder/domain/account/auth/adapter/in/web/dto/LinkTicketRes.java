package com.moneyminder.domain.account.auth.adapter.in.web.dto;

import lombok.Builder;

@Builder
public record LinkTicketRes(
        String ticket
) {

    public static LinkTicketRes from(String ticket) {
        return LinkTicketRes.builder()
                .ticket(ticket)
                .build();
    }
}
