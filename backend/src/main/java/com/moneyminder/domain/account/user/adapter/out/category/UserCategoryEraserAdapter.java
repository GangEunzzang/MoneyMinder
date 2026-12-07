package com.moneyminder.domain.account.user.adapter.out.category;

import com.moneyminder.domain.ledger.category.application.port.in.CategoryUseCase;
import com.moneyminder.domain.account.user.application.port.out.OwnedDataEraser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@RequiredArgsConstructor
@Component
public class UserCategoryEraserAdapter implements OwnedDataEraser {

    private final CategoryUseCase categoryUseCase;

    @Override
    public void eraseAllOf(Long userId) {
        categoryUseCase.deleteAllByUser(userId);
    }
}
