package com.moneyminder.domain.savingsplan.adapter.in.web;

import com.moneyminder.domain.savingsplan.adapter.in.web.dto.SavingsPlanSaveReq;
import com.moneyminder.domain.savingsplan.application.port.in.SavingsPlanQuery;
import com.moneyminder.domain.savingsplan.application.port.in.SavingsPlanUseCase;
import com.moneyminder.domain.savingsplan.application.port.in.dto.response.SavingsPlanServiceRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Slf4j
@RequiredArgsConstructor
@RequestMapping("/api/v1/savings-plans")
@RestController
public class SavingsPlanController {

    private final SavingsPlanUseCase savingsPlanUseCase;
    private final SavingsPlanQuery savingsPlanQuery;

    @GetMapping
    public DataResponse<SavingsPlanServiceRes> getMine(@CurrentUserId Long userId) {
        return DataResponse.of(savingsPlanQuery.getByUserId(userId));
    }

    @PutMapping
    public DataResponse<SavingsPlanServiceRes> save(@CurrentUserId Long userId,
            @Valid @RequestBody SavingsPlanSaveReq request) {
        return DataResponse.of(savingsPlanUseCase.save(request.toService(userId)));
    }
}
