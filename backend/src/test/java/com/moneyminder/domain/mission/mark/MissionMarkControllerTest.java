package com.moneyminder.domain.mission.mark;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

class MissionMarkControllerTest extends ControllerTest {

    private static final String MARKS = "/api/v1/mission-marks";
    private static final String REMINDERS = "/api/v1/mission-reminders";
    private static final Long USER_A = 1L;
    private static final Long USER_B = 2L;

    @DisplayName("같은 표시를 두 번 올려도 하나만 남고, 남의 표시는 보이지 않는다.")
    @Test
    void whenAddedTwice_thenSingleMark() {
        표시_추가(USER_A, "CELEBRATION", "cafe-diet:2026-03-02");
        int again = 표시_추가(USER_A, "CELEBRATION", "cafe-diet:2026-03-02").statusCode();
        표시_추가(USER_B, "BADGE", "first");

        assertThat(again).isEqualTo(200);
        assertThat(표시_목록(USER_A)).containsExactly(Map.of("kind", "CELEBRATION", "key", "cafe-diet:2026-03-02"));
    }

    @DisplayName("지운 표시는 사라지고, 없는 것을 지워도 남의 표시는 그대로다.")
    @Test
    void whenRemoved_thenOnlyMineGone() {
        표시_추가(USER_A, "CONFIRMED_DAY", "2026-03-11");
        표시_추가(USER_B, "CONFIRMED_DAY", "2026-03-11");

        int first = 표시_삭제(USER_A).statusCode();
        int second = 표시_삭제(USER_A).statusCode();

        assertThat(List.of(first, second)).containsExactly(200, 200);
        assertThat(표시_목록(USER_A)).isEmpty();
        assertThat(표시_목록(USER_B)).hasSize(1);
    }

    @DisplayName("모르는 종류 · 빈 키 · 날짜가 아닌 확인한 날은 400 이다.")
    @Test
    void whenInvalidMark_thenBadRequest() {
        assertThat(표시_추가(USER_A, "STREAK", "x").statusCode()).isEqualTo(400);
        assertThat(표시_추가(USER_A, "BADGE", " ").statusCode()).isEqualTo(400);
        assertThat(표시_추가(USER_A, "BADGE", "a".repeat(61)).statusCode()).isEqualTo(400);
        assertThat(표시_추가(USER_A, "CONFIRMED_DAY", "2026-02-30").statusCode()).isEqualTo(400);
        assertThat(표시_목록(USER_A)).isEmpty();
    }

    @DisplayName("리마인더 시각은 정하기 전에는 없고, 정하면 마지막 값이 남으며, 24시는 거절한다.")
    @Test
    void whenReminderSaved_thenLastHourKept() {
        Object before = 요청(USER_A).get(REMINDERS).jsonPath().get("data");
        요청(USER_A).body(Map.of("remindHour", 7)).put(REMINDERS);
        요청(USER_A).body(Map.of("remindHour", 0)).put(REMINDERS);
        int tooLate = 요청(USER_A).body(Map.of("remindHour", 24)).put(REMINDERS).statusCode();
        int missing = 요청(USER_A).body(Map.of()).put(REMINDERS).statusCode();

        assertThat(before).isNull();
        assertThat(List.of(tooLate, missing)).containsExactly(400, 400);
        assertThat(요청(USER_A).get(REMINDERS).jsonPath().getInt("data.remindHour")).isZero();
        assertThat(요청(USER_B).get(REMINDERS).jsonPath().<Object>get("data")).isNull();
    }

    private RequestSpecification 요청(Long userId) {
        return RestAssured.given()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId));
    }

    private ExtractableResponse<Response> 표시_추가(Long userId, String kind, String key) {
        return 요청(userId).body(Map.of("kind", kind, "key", key)).post(MARKS).then().extract();
    }

    private ExtractableResponse<Response> 표시_삭제(Long userId) {
        return 요청(userId).queryParam("kind", "CONFIRMED_DAY").queryParam("key", "2026-03-11").delete(MARKS)
                .then().extract();
    }

    private List<Map<String, String>> 표시_목록(Long userId) {
        return 요청(userId).get(MARKS).jsonPath().getList("data");
    }
}
