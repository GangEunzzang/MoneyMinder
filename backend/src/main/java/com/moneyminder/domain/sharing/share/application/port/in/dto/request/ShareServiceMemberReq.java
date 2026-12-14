package com.moneyminder.domain.sharing.share.application.port.in.dto.request;

import lombok.Builder;

/**
 * 멤버 확인은 부르는 쪽이 이미 끝냈다. userId 는 그 확인에서 받은 지금 멤버다.
 */
@Builder
public record ShareServiceMemberReq(
        Long groupId,
        Long userId
) {

}
