package com.moneyminder.domain.invest.profile.adapter.in.web;

import com.moneyminder.domain.invest.profile.adapter.in.web.dto.InvestProfilePatchReq;
import com.moneyminder.domain.invest.profile.adapter.in.web.dto.InvestProfileSaveReq;
import com.moneyminder.domain.invest.profile.application.port.in.InvestProfileQuery;
import com.moneyminder.domain.invest.profile.application.port.in.InvestProfileUseCase;
import com.moneyminder.domain.invest.profile.application.port.in.dto.response.InvestProfileRes;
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
@RequestMapping("/api/v1/invest-profiles")
@RestController
public class InvestProfileController {

    private final InvestProfileUseCase investProfileUseCase;
    private final InvestProfileQuery investProfileQuery;

    @GetMapping
    public DataResponse<InvestProfileRes> getMine(@CurrentUserId Long userId) {
        return DataResponse.of(investProfileQuery.findByUserId(userId).orElse(null));
    }

    @PutMapping
    public DataResponse<InvestProfileRes> save(@CurrentUserId Long userId,
            @Valid @RequestBody InvestProfileSaveReq request) {
        return DataResponse.of(investProfileUseCase.save(request.toService(userId)));
    }

    @PatchMapping
    public DataResponse<InvestProfileRes> patch(@CurrentUserId Long userId,
            @Valid @RequestBody InvestProfilePatchReq request) {
        return DataResponse.of(investProfileUseCase.patch(request.toService(userId)));
    }
}
