package com.moneyminder.monitoring;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.moneyminder.global.exception.BaseException;
import com.moneyminder.global.exception.GlobalRestExceptionHandler;
import com.moneyminder.global.exception.ResultCode;
import com.moneyminder.global.failure.FilterCrashFilter;
import com.moneyminder.global.failure.RequestFailureInterceptor;
import com.moneyminder.monitoring.adapter.in.event.FailureListener;
import com.moneyminder.monitoring.application.port.out.AlertSender;
import com.moneyminder.monitoring.application.service.FailureAlertService;
import com.moneyminder.monitoring.domain.Alert;
import jakarta.servlet.Filter;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.context.annotation.AnnotationConfigApplicationContext;
import org.springframework.context.support.StaticApplicationContext;
import org.springframework.http.converter.json.MappingJackson2HttpMessageConverter;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.ExceptionHandlerExceptionResolver;

class RequestFailureAlertTest {

    private final List<Alert> alerts = new ArrayList<>();
    private final Clock clock = mock(Clock.class);
    private AlertSender sender = alerts::add;
    private Instant now = Instant.parse("2026-12-22T00:00:00Z");
    private AnnotationConfigApplicationContext context;
    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        when(clock.instant()).thenAnswer(invocation -> now);
        context = new AnnotationConfigApplicationContext();
        context.registerBean(Clock.class, () -> clock);
        context.registerBean(AlertSender.class, () -> alert -> sender.send(alert));
        context.register(FailureAlertService.class, FailureListener.class);
        context.refresh();
        mockMvc = MockMvcBuilders.standaloneSetup(new FailingController())
                .setControllerAdvice(new GlobalRestExceptionHandler(context))
                .addInterceptors(new RequestFailureInterceptor(context))
                .build();
        loginAs("1");
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
        context.close();
    }

    @Nested
    class 반복_실패 {

        @DisplayName("한 사람의 같은 실패가 다섯 번 쌓이면 한 번만 알린다. 기록 번호가 달라도 같은 실패다.")
        @Test
        void whenSameFailureRepeats_thenAlertsOnce() throws Exception {
            fail(4);
            assertThat(alerts).isEmpty();

            fail(10);
            assertThat(alerts).singleElement().satisfies(alert -> {
                assertThat(alert.level()).isEqualTo(Alert.Level.WARNING);
                assertThat(alert.target()).isEqualTo(new Alert.Field("요청", "POST /records/{id}"));
                assertThat(alert.fields()).containsExactly(
                        new Alert.Field("응답", "404 PAYMENT_METHOD_NOT_FOUND"),
                        new Alert.Field("사용자", "1"),
                        new Alert.Field("발생", "1시간 내 5회"));
            });
        }

        @DisplayName("한 시간에 걸쳐 띄엄띄엄 난 실패는 알리지 않는다.")
        @Test
        void whenFailuresAreSparse_thenStaysQuiet() throws Exception {
            for (int i = 0; i < 10; i++) {
                fail(1);
                now = now.plus(Duration.ofMinutes(20));
            }

            assertThat(alerts).isEmpty();
        }

        @DisplayName("하루가 지나도 계속 실패하면 다시 알린다.")
        @Test
        void whenStillFailingNextDay_thenAlertsAgain() throws Exception {
            fail(5);
            now = now.plus(Duration.ofDays(1));
            fail(5);

            assertThat(alerts).hasSize(2);
        }

        @DisplayName("서로 다른 사람의 실패는 합쳐 세지 않는다.")
        @Test
        void whenDifferentUsersFail_thenCountsSeparately() throws Exception {
            fail(4);
            loginAs("2");
            fail(4);

            assertThat(alerts).isEmpty();
        }

        @DisplayName("로그인이 풀려 나는 401 은 아무리 쌓여도 알리지 않는다.")
        @Test
        void whenUnauthorizedRepeats_thenStaysQuiet() throws Exception {
            for (int i = 0; i < 10; i++) {
                mockMvc.perform(post("/sessions"));
            }

            assertThat(alerts).isEmpty();
        }
    }

    @Nested
    class 서버_오류 {

        @DisplayName("바로 알리되, 사용자가 넣은 값과 예외 메시지는 담지 않는다.")
        @Test
        void whenCrashed_thenAlertsWithoutUserValues() throws Exception {
            mockMvc.perform(post("/crash/987654321").content("비밀 메모")).andExpect(status().isInternalServerError());

            assertThat(alerts).singleElement().satisfies(alert -> {
                assertThat(alert.level()).isEqualTo(Alert.Level.ERROR);
                assertThat(alert.fields()).extracting(Alert.Field::label).containsExactly("오류", "위치", "추적 번호");
                assertThat(alert.target().value()).isEqualTo("POST /crash/{id}");
                assertThat(alert.fields().get(0).value()).isEqualTo("IllegalStateException");
                assertThat(alert.fields().get(1).value()).startsWith("RequestFailureAlertTest.java:");
                assertThat(alert.fields().get(2).value()).matches("[0-9a-f]{8}");
                assertThat(alert.toString()).doesNotContain("비밀", "987654321");
            });
        }

        @DisplayName("같은 오류가 몰리면 10분에 한 번만 알리고, 다음 알림에 그사이 횟수를 적는다.")
        @Test
        void whenSameCrashFloods_thenGrouped() throws Exception {
            for (int i = 0; i < 100; i++) {
                mockMvc.perform(post("/crash/" + i));
            }
            assertThat(alerts).hasSize(1);

            now = now.plus(Duration.ofMinutes(10));
            mockMvc.perform(post("/crash/1"));

            assertThat(alerts).hasSize(2);
            assertThat(alerts.get(1).fields()).contains(new Alert.Field("추가 발생", "직전 알림 이후 99건"));
        }

        @DisplayName("컨트롤러 앞 필터에서 난 오류도 같은 응답을 주고 알린다.")
        @Test
        void whenFilterCrashes_thenAlertsToo() throws Exception {
            MockMvc filtered = mockMvcWith((request, response, chain) -> {
                throw new IllegalStateException("비밀");
            });

            filtered.perform(post("/records/1"))
                    .andExpect(status().isInternalServerError())
                    .andExpect(jsonPath("$.message").value(ResultCode.INTERNAL_ERROR.getMessage()));

            assertThat(alerts).singleElement().satisfies(alert ->
                    assertThat(alert.fields().get(1).value()).startsWith("RequestFailureAlertTest"));
        }

        @DisplayName("알림을 보내다 실패해도 사용자가 받는 오류 응답은 그대로다.")
        @Test
        void whenSenderFails_thenResponseUnchanged() throws Exception {
            sender = alert -> {
                throw new IllegalStateException("알림 고장");
            };

            mockMvc.perform(post("/crash/1")).andExpect(status().isInternalServerError());
        }
    }

    private MockMvc mockMvcWith(Filter failing) {
        ExceptionHandlerExceptionResolver resolver = new ExceptionHandlerExceptionResolver();
        StaticApplicationContext advice = new StaticApplicationContext();
        advice.registerBean(GlobalRestExceptionHandler.class, () -> new GlobalRestExceptionHandler(context));
        resolver.setApplicationContext(advice);
        resolver.setMessageConverters(List.of(new MappingJackson2HttpMessageConverter()));
        resolver.afterPropertiesSet();

        return MockMvcBuilders.standaloneSetup(new FailingController())
                .addFilters(new FilterCrashFilter(resolver), failing)
                .build();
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
        void upload(@PathVariable("id") Long id) {
            throw new BaseException(ResultCode.PAYMENT_METHOD_NOT_FOUND);
        }

        @PostMapping("/sessions")
        void refuse() {
            throw new BaseException(ResultCode.LOGIN_CODE_INVALID);
        }

        @PostMapping("/crash/{id}")
        void crash(@PathVariable("id") Long id) {
            throw new IllegalStateException("비밀 메모 " + id);
        }
    }
}
