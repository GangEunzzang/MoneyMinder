package com.moneyminder.domain.ledger.category.adapter.in.startup;

import com.moneyminder.domain.ledger.category.application.port.in.CategoryUseCase;
import jakarta.annotation.PostConstruct;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Profile("!test")
@RequiredArgsConstructor
@Component
public class CategoryInitializer {

    private final CategoryUseCase categoryUseCase;

    @PostConstruct
    public void initialize() {
        categoryUseCase.registerDefaults();
    }
}
