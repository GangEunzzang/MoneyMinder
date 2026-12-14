package com.moneyminder.domain.sharing.share.adapter.in.web;

import com.moneyminder.domain.sharing.share.adapter.in.web.dto.AutoSharePreviewReq;
import com.moneyminder.domain.sharing.share.adapter.in.web.dto.AutoShareRuleReq;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleQuery;
import com.moneyminder.domain.sharing.share.application.port.in.AutoShareRuleUseCase;
import com.moneyminder.domain.sharing.share.application.port.in.dto.request.AutoShareRuleServiceCardReq;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoSharePreviewRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoShareRuleRes;
import com.moneyminder.domain.sharing.share.application.port.in.dto.response.AutoShareRuleStateRes;
import com.moneyminder.global.annotation.CurrentUserId;
import com.moneyminder.global.response.DataResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.ModelAttribute;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RequiredArgsConstructor
@RequestMapping("/api/v1/payment-methods/{paymentMethodId}/auto-share")
@RestController
public class AutoShareRuleController {

    private final AutoShareRuleUseCase autoShareRuleUseCase;
    private final AutoShareRuleQuery autoShareRuleQuery;

    @PutMapping
    public DataResponse<AutoShareRuleRes> turnOn(@CurrentUserId Long userId, @PathVariable Long paymentMethodId,
            @Valid @RequestBody AutoShareRuleReq request) {
        return DataResponse.of(autoShareRuleUseCase.turnOn(request.toService(paymentMethodId, userId)));
    }

    @DeleteMapping
    public DataResponse<Void> turnOff(@CurrentUserId Long userId, @PathVariable Long paymentMethodId) {
        autoShareRuleUseCase.turnOff(cardRequest(paymentMethodId, userId));

        return DataResponse.empty();
    }

    @GetMapping
    public DataResponse<AutoShareRuleStateRes> get(@CurrentUserId Long userId, @PathVariable Long paymentMethodId) {
        return DataResponse.of(autoShareRuleQuery.getRule(cardRequest(paymentMethodId, userId)));
    }

    @GetMapping("/previews")
    public DataResponse<AutoSharePreviewRes> preview(@CurrentUserId Long userId, @PathVariable Long paymentMethodId,
            @Valid @ModelAttribute AutoSharePreviewReq request) {
        return DataResponse.of(autoShareRuleQuery.getPreview(request.toService(paymentMethodId, userId)));
    }

    private AutoShareRuleServiceCardReq cardRequest(Long paymentMethodId, Long userId) {
        return AutoShareRuleServiceCardReq.builder()
                .paymentMethodId(paymentMethodId)
                .userId(userId)
                .build();
    }
}
