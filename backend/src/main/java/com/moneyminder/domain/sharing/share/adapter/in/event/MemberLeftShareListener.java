package com.moneyminder.domain.sharing.share.adapter.in.event;

import com.moneyminder.domain.sharing.group.domain.event.ShareGroupEvent;
import com.moneyminder.domain.sharing.share.application.port.in.AssetShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberLeftReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

/**
 * 나가는 트랜잭션 안에서 지운다. 나중에 지우면 그사이 다시 들어온 멤버가 새로 공유한 것까지 사라진다.
 */
@RequiredArgsConstructor
@Component
public class MemberLeftShareListener {

    private final RecordShareUseCase recordShareUseCase;
    private final AutoShareRuleUseCase autoShareRuleUseCase;
    private final AssetShareUseCase assetShareUseCase;

    @EventListener
    public void on(ShareGroupEvent.MemberLeft event) {
        ShareServiceMemberLeftReq request = memberLeftRequestOf(event);

        recordShareUseCase.removeMember(request);
        autoShareRuleUseCase.removeMember(request);
        assetShareUseCase.removeMember(request);
    }

    private static ShareServiceMemberLeftReq memberLeftRequestOf(ShareGroupEvent.MemberLeft event) {
        return ShareServiceMemberLeftReq.builder()
                .groupId(event.groupId())
                .userId(event.userId())
                .build();
    }
}
