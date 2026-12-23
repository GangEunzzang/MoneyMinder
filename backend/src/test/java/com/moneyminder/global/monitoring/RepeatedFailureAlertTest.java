package com.moneyminder.global.monitoring;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.moneyminder.global.application.SlackService;
import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.GlobalRestExceptionHandler;
import com.moneyminder.global.exception.ResultCode;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

class RepeatedFailureAlertTest {

    private static final RepeatedFailure UPLOAD =
            new RepeatedFailure("사용자 1", "POST", "/records/{id}", "404 PAYMENT_METHOD_NOT_FOUND");

    private final SlackService slackService = mock(SlackService.class);
    private final Clock clock = mock(Clock.class);
    private Instant now = Instant.parse("2026-12-22T00:00:00Z");
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        when(clock.instant()).thenAnswer(invocation -> now);
        mockMvc = MockMvcBuilders.standaloneSetup(new FailingController())
                .setControllerAdvice(new GlobalRestExceptionHandler(slackService, new MockEnvironment()))
                .addInterceptors(new RepeatedFailureInterceptor(new RepeatedFailureDetector(clock), slackService))
                .build();
        loginAs("1");
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @DisplayName("한 사람의 같은 실패가 다섯 번 쌓이면 한 번만 알린다. 기록 번호가 달라도 같은 실패다.")
    @Test
    void whenSameFailureRepeats_thenAlertsOnce() throws Exception {
        fail(4);
        verify(slackService, never()).send(any(RepeatedFailure.class));

        fail(10);
        verify(slackService, times(1)).send(UPLOAD);
    }

    @DisplayName("한 시간에 걸쳐 띄엄띄엄 난 실패는 알리지 않는다.")
    @Test
    void whenFailuresAreSparse_thenStaysQuiet() throws Exception {
        for (int i = 0; i < 10; i++) {
            fail(1);
            now = now.plus(Duration.ofMinutes(20));
        }

        verify(slackService, never()).send(any(RepeatedFailure.class));
    }

    @DisplayName("하루가 지나도 계속 실패하면 다시 알린다.")
    @Test
    void whenStillFailingNextDay_thenAlertsAgain() throws Exception {
        fail(5);
        now = now.plus(Duration.ofDays(1));
        fail(5);

        verify(slackService, times(2)).send(UPLOAD);
    }

    @DisplayName("서로 다른 사람의 실패는 합쳐 세지 않는다.")
    @Test
    void whenDifferentUsersFail_thenCountsSeparately() throws Exception {
        fail(4);
        loginAs("2");
        fail(4);

        verify(slackService, never()).send(any(RepeatedFailure.class));
    }

    @DisplayName("로그인이 풀려 나는 401 은 아무리 쌓여도 알리지 않는다.")
    @Test
    void whenUnauthorizedRepeats_thenStaysQuiet() throws Exception {
        for (int i = 0; i < 10; i++) {
            mockMvc.perform(post("/sessions"));
        }

        verify(slackService, never()).send(any(RepeatedFailure.class));
    }

    private void loginAs(String userId) {
        SecurityContextHolder.getContext().setAuthentication(new TestingAuthenticationToken(userId, null));
    }

    private void fail(int times) throws Exception {
        for (int i = 0; i < times; i++) {
            mockMvc.perform(post("/records/" + i));
        }
    }

    @RestController
    static class FailingController {

        @PostMapping("/records/{id}")
        void upload(@PathVariable Long id) {
            throw new BaseException(ResultCode.PAYMENT_METHOD_NOT_FOUND);
        }

        @PostMapping("/sessions")
        void refuse() {
            throw new BaseException(ResultCode.LOGIN_CODE_INVALID);
        }
    }
}
