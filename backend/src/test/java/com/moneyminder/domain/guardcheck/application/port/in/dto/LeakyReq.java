package com.moneyminder.domain.guardcheck.application.port.in.dto;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.ResultCode;

public record LeakyReq(Long id) {

    public void validate() {
        throw new BaseException(ResultCode.INVALID_INPUT_VALUE);
    }
}
