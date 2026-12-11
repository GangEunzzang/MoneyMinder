package com.moneyminder.domain.ledger.keyword;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.assertAll;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import com.moneyminder.SeedData;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;

public class CategoryKeywordControllerTest extends ControllerTest {

    private static final String URL = "/api/v1/category-keywords";

    @Autowired
    private SeedData seedData;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void seed() {
        seedData.loadCategoryKeywordSeed();
    }

    @DisplayName("토큰이 없으면 낱말표도 판도 401 을 준다.")
    @Test
    void whenNoToken_thenUnauthorized() {
        assertAll(
                () -> assertThat(요청("", false).statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value()),
                () -> assertThat(요청("/version", false).statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value())
        );
    }

    @DisplayName("묶음 순서대로 카테고리 코드 · 맞출 이름 · 낱말을 한 번에 준다.")
    @Test
    void whenGetKeywords_thenGroupsInOrder() {
        ExtractableResponse<Response> response = 요청("", true);
        List<String> words = response.jsonPath().getList("data.groups.words.flatten()", String.class);

        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getList("data.groups.categoryCode", String.class))
                        .containsExactly("cafe", "transport", "subscription", "telecom", "health", "culture",
                                "beauty", "travel", "education", "shopping", "living", "food"),
                () -> assertThat(response.jsonPath().getMap("data.groups[0]"))
                        .containsOnlyKeys("categoryCode", "labels", "words"),
                () -> assertThat(response.jsonPath().getList("data.groups[0].labels", String.class))
                        .containsExactly("카페", "커피", "간식"),
                () -> assertThat(response.jsonPath().getList("data.groups[0].words", String.class))
                        .contains("스타벅스", "메가커피"),
                () -> assertThat(words).hasSizeGreaterThan(400).doesNotHaveDuplicates()
        );
    }

    @DisplayName("판은 내용이 같으면 그대로이고, 낱말을 더하면 바뀌며 다음 조회부터 그 낱말이 나온다.")
    @Test
    void whenWordAdded_thenVersionChanges() {
        String before = 요청("/version", true).jsonPath().getString("data.version");
        String inDocument = 요청("", true).jsonPath().getString("data.version");

        jdbcTemplate.update("insert into category_keyword (category_code, word, create_time, update_time) "
                + "values ('cafe', '테스트커피', now(), now())");

        ExtractableResponse<Response> after = 요청("", true);

        assertAll(
                () -> assertThat(before).hasSize(16).isEqualTo(inDocument),
                () -> assertThat(after.jsonPath().getString("data.version")).isNotEqualTo(before),
                () -> assertThat(after.jsonPath().getList("data.groups[0].words", String.class)).contains("테스트커피")
        );
    }

    private static ExtractableResponse<Response> 요청(String path, boolean withToken) {
        var request = RestAssured.given().log().all().contentType(MediaType.APPLICATION_JSON_VALUE);
        if (withToken) {
            request = request.header("Authorization", "Bearer " + AuthHelper.getAccessToken());
        }

        return request.when().get(URL + path).then().log().all().extract();
    }
}
