package com.moneyminder.domain.ledger.category.adapter.in.event;

import com.moneyminder.domain.account.user.domain.event.UserEvent;
import com.moneyminder.domain.ledger.category.application.port.in.CategoryUseCase;
import com.moneyminder.domain.ledger.category.application.port.in.dto.request.CategoryServiceWithdrawReq;
import lombok.RequiredArgsConstructor;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserWithdrawnCategoryListener {

    private final CategoryUseCase categoryUseCase;

    @EventListener
    public void on(UserEvent.Withdrawn event) {
        categoryUseCase.deleteAllByUser(CategoryServiceWithdrawReq.builder()
                .userId(event.userId())
                .build());
    }
}
