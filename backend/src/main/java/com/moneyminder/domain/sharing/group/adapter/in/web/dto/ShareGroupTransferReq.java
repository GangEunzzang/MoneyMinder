package com.moneyminder.domain.sharing.group.adapter.in.web.dto;

import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceTransferReq;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ShareGroupTransferReq(

        @NotBlank
        @Size(max = 100)
        String ticket
) {

    public ShareGroupServiceTransferReq toService(Long userId) {
        return ShareGroupServiceTransferReq.builder()
                .userId(userId)
                .ticket(ticket)
                .build();
    }

    @Override
    public String toString() {
        return "ShareGroupTransferReq[ticket=****]";
    }
}
