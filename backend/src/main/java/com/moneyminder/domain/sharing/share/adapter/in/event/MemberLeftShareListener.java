package com.moneyminder.domain.sharing.share.adapter.in.event;

import com.moneyminder.domain.sharing.group.domain.event.ShareGroupEvent;
import com.moneyminder.domain.sharing.share.application.port.in.AssetShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.RecordShareUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.ShareServiceMemberLeftReq;
import lombok.RequiredArgsConstructor;
import org.springframework.modulith.events.ApplicationModuleListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class MemberLeftShareListener {

    private final RecordShareUseCase recordShareUseCase;
    private final AutoShareRuleUseCase autoShareRuleUseCase;
    private final AssetShareUseCase assetShareUseCase;

    @ApplicationModuleListener
    public void removeRecords(ShareGroupEvent.MemberLeft event) {
        recordShareUseCase.removeMember(memberLeftRequestOf(event));
    }

    @ApplicationModuleListener
    public void removeRules(ShareGroupEvent.MemberLeft event) {
        autoShareRuleUseCase.removeMember(memberLeftRequestOf(event));
    }

    @ApplicationModuleListener
    public void removeAssets(ShareGroupEvent.MemberLeft event) {
        assetShareUseCase.removeMember(memberLeftRequestOf(event));
    }

    private static ShareServiceMemberLeftReq memberLeftRequestOf(ShareGroupEvent.MemberLeft event) {
        return ShareServiceMemberLeftReq.builder()
                .groupId(event.groupId())
                .userId(event.userId())
                .build();
    }
}
