package com.moneyminder.domain.sharing.group.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import com.moneyminder.domain.sharing.group.application.port.in.dto.request.ShareGroupServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

// 탈퇴와 한 트랜잭션이어야 해서 커밋 뒤 리스너(@ApplicationModuleListener)로 바꾸지 않는다
@RequiredArgsConstructor
@Component
public class UserWithdrawnListener {

    private final ShareGroupUseCase shareGroupUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        shareGroupUseCase.withdraw(ShareGroupServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}
