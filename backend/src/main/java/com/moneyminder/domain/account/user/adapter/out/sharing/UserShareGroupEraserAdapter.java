package com.moneyminder.domain.account.user.adapter.out.sharing;

import com.moneyminder.domain.account.user.application.port.out.OwnedDataEraser;
import com.moneyminder.domain.sharing.group.application.port.in.ShareGroupUseCase;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserShareGroupEraserAdapter implements OwnedDataEraser {

    private final ShareGroupUseCase shareGroupUseCase;

    @Override
    public void eraseAllOf(Long userId) {
        shareGroupUseCase.leaveAllByUser(userId);
    }
}
