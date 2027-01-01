package com.moneyminder.global.response;

import com.moneyminder.global.exception.ResultCode;
import lombok.Getter;

@Getter
public final class ErrorResponse extends APIResponse {

    private ErrorResponse(ResultCode code) {
        super( code.getCode(), code.getMessage());
    }

    private ErrorResponse(ResultCode code, String message) {
        super(code.getCode(), code.getMessage(message));
    }


    public static ErrorResponse of(ResultCode code) {
        return new ErrorResponse(code);
    }

    public static ErrorResponse of(ResultCode code, String message) {
        return new ErrorResponse(code, message);
    }
}
