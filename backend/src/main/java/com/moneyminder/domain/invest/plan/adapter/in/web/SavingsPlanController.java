package com.moneyminder.domain.invest.plan.adapter.in.web;

import com.moneyminder.domain.invest.plan.adapter.in.web.dto.SavingsPlanPatchReq;
import com.moneyminder.domain.invest.plan.adapter.in.web.dto.SavingsPlanSaveReq;
import com.moneyminder.domain.invest.plan.application.port.in.SavingsPlanQuery;
import com.moneyminder.domain.invest.plan.application.port.in.SavingsPlanUseCase;
import com.moneyminder.domain.invest.plan.application.port.in.dto.response.SavingsPlanRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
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
    public DataResponse<SavingsPlanRes> getMine(@CurrentUserId Long userId) {
        return DataResponse.of(savingsPlanQuery.getByUserId(userId));
    }

    @PutMapping
    public DataResponse<SavingsPlanRes> save(@CurrentUserId Long userId,
            @Valid @RequestBody SavingsPlanSaveReq request) {
        return DataResponse.of(savingsPlanUseCase.save(request.toService(userId)));
    }

    @PatchMapping
    public DataResponse<SavingsPlanRes> patch(@CurrentUserId Long userId,
            @Valid @RequestBody SavingsPlanPatchReq request) {
        return DataResponse.of(savingsPlanUseCase.patch(request.toService(userId)));
    }
}
