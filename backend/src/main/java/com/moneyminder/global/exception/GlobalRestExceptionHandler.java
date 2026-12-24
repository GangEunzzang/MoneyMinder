package com.moneyminder.global.exception;

import com.moneyminder.global.failure.RequestCrashed;
import com.moneyminder.global.failure.RoutePattern;
import com.moneyminder.global.response.ErrorResponse;
import io.micrometer.core.instrument.config.validate.ValidationException;
import jakarta.servlet.http.HttpServletRequest;
import java.sql.DataTruncation;
import java.sql.SQLException;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.ConcurrencyFailureException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.BindException;
import org.springframework.validation.ObjectError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.NoHandlerFoundException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@Slf4j
@RequiredArgsConstructor
@RestControllerAdvice
public class GlobalRestExceptionHandler {

    private final ApplicationEventPublisher events;

    @ExceptionHandler(BaseException.class)
    protected ResponseEntity<ErrorResponse> handleBaseException(BaseException e) {
        return ResponseEntity
                .status(e.getResultCode().getHttpStatus())
                .body(ErrorResponse.of(e.getResultCode(), e.getMessage()));
    }

    @ExceptionHandler(ValidationException.class)
    protected ResponseEntity<ErrorResponse> handleValidationException(ValidationException e) {
        return ResponseEntity
                .badRequest()
                .body(ErrorResponse.of(ResultCode.INVALID_INPUT_VALUE, e.getMessage()));
    }

    @ExceptionHandler(BindException.class)
    public ResponseEntity<ErrorResponse> bindException(BindException e) {
        List<ObjectError> allErrors = e.getAllErrors();
        String sb = allErrors.stream()
                .map(error -> error.getDefaultMessage() + "\n")
                .collect(Collectors.joining());

        return ResponseEntity
                .badRequest()
                .body(ErrorResponse.of(ResultCode.INVALID_INPUT_VALUE, sb));
    }

    @ExceptionHandler({
            HttpMessageNotReadableException.class,
            MethodArgumentTypeMismatchException.class,
            MissingServletRequestParameterException.class,
            IllegalArgumentException.class
    })
    protected ResponseEntity<ErrorResponse> handleBadRequest(Exception e) {
        return ResponseEntity
                .badRequest()
                .body(ErrorResponse.of(ResultCode.INVALID_INPUT_VALUE));
    }

    @ExceptionHandler({NoResourceFoundException.class, NoHandlerFoundException.class})
    protected ResponseEntity<ErrorResponse> handleNotFound(Exception e) {
        return ResponseEntity
                .status(ResultCode.NOT_FOUND.getHttpStatus())
                .body(ErrorResponse.of(ResultCode.NOT_FOUND));
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    protected ResponseEntity<ErrorResponse> handleMethodNotAllowed(HttpRequestMethodNotSupportedException e) {
        HttpHeaders headers = new HttpHeaders();
        if (e.getSupportedHttpMethods() != null) {
            headers.setAllow(e.getSupportedHttpMethods());
        }

        return ResponseEntity
                .status(ResultCode.METHOD_NOT_ALLOWED.getHttpStatus())
                .headers(headers)
                .body(ErrorResponse.of(ResultCode.METHOD_NOT_ALLOWED));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    protected ResponseEntity<ErrorResponse> handleDataIntegrityViolation(DataIntegrityViolationException e) {
        ResultCode resultCode = isTooLargeValue(e) ? ResultCode.INVALID_INPUT_VALUE : ResultCode.DUPLICATED_REQUEST;

        return ResponseEntity
                .status(resultCode.getHttpStatus())
                .body(ErrorResponse.of(resultCode));
    }

    @ExceptionHandler(ConcurrencyFailureException.class)
    protected ResponseEntity<ErrorResponse> handleConcurrencyFailure(ConcurrencyFailureException e) {
        return ResponseEntity
                .status(ResultCode.DUPLICATED_REQUEST.getHttpStatus())
                .body(ErrorResponse.of(ResultCode.DUPLICATED_REQUEST));
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    protected ResponseEntity<ErrorResponse> handleMediaTypeNotSupported(HttpMediaTypeNotSupportedException e) {
        return ResponseEntity
                .status(ResultCode.UNSUPPORTED_MEDIA_TYPE.getHttpStatus())
                .body(ErrorResponse.of(ResultCode.UNSUPPORTED_MEDIA_TYPE));
    }

    @ExceptionHandler(Exception.class)
    protected ResponseEntity<ErrorResponse> handleException(HttpServletRequest request, Exception e) {
        String traceId = UUID.randomUUID().toString().substring(0, 8);
        log.error("처리하지 못한 예외 [{}]: {} {}", traceId, request.getMethod(), request.getRequestURI(), e);
        events.publishEvent(RequestCrashed.of(traceId, request.getMethod(), RoutePattern.of(request), e));

        return ResponseEntity
                .internalServerError()
                .body(ErrorResponse.of(ResultCode.INTERNAL_ERROR, ResultCode.INTERNAL_ERROR.getMessage()));
    }

    /** SQLState 22 = 칸에 담을 수 없는 값(너무 긴 글자 · 너무 큰 수). */
    private boolean isTooLargeValue(DataIntegrityViolationException e) {
        Throwable cause = e.getMostSpecificCause();

        return cause instanceof DataTruncation
                || (cause instanceof SQLException sql && sql.getSQLState() != null
                && sql.getSQLState().startsWith("22"));
    }
}
