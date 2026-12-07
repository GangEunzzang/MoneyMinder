package com.moneyminder.domain.invest.content;

import static com.moneyminder.domain.invest.content.InvestContentTestHelper.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;
import static org.junit.jupiter.api.Assertions.assertAll;

import com.moneyminder.ControllerTest;
import com.moneyminder.SeedData;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;

public class InvestContentControllerTest extends ControllerTest {

    @Autowired
    private SeedData seedData;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @BeforeEach
    void seed() {
        seedData.loadInvestContentSeed();
    }

    @DisplayName("토큰이 없으면 내용도 판도 401 을 준다.")
    @Test
    void whenNoToken_thenUnauthorized() {
        assertAll(
                () -> assertThat(토큰_없이_조회_요청("").statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value()),
                () -> assertThat(토큰_없이_조회_요청("/version").statusCode())
                        .isEqualTo(HttpStatus.UNAUTHORIZED.value())
        );
    }

    @DisplayName("묶음 · 용어 · 기준값 · 문구를 정해 둔 순서대로 한 번에 준다.")
    @Test
    void whenGetContent_thenWholeDocument() {
        ExtractableResponse<Response> response = 투자_정보_조회_요청();

        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getMap("data"))
                        .containsOnlyKeys("version", "groups", "glossary", "parameters", "texts"),
                () -> assertThat(response.jsonPath().getList("data.groups.code", String.class))
                        .containsExactly("SAFE", "POLICY", "TAX", "MARKET"),
                () -> assertThat(response.jsonPath().getMap("data.groups[0]")).containsOnlyKeys("code", "label", "hint"),
                () -> assertThat(response.jsonPath().getString("data.groups[2].label")).isEqualTo("절세 계좌"),
                () -> assertThat(response.jsonPath().getList("data.glossary.group", String.class))
                        .containsExactly("세금", "상품", "위험"),
                () -> assertThat(response.jsonPath().getList("data.glossary[0].items.term", String.class))
                        .containsExactly("세액공제", "소득공제", "비과세", "분리과세", "총급여", "금융소득종합과세"),
                () -> assertThat(response.jsonPath().getList("data.glossary[1].items")).hasSize(4),
                () -> assertThat(response.jsonPath().getList("data.glossary[2].items")).hasSize(5),
                () -> assertThat(response.jsonPath().getList("data.parameters")).hasSize(23),
                () -> assertThat(response.jsonPath().getMap("data.parameters[0]")).containsOnlyKeys(
                        "key", "type", "value", "text", "unit", "label", "asOf", "source"),
                () -> assertThat(response.jsonPath().getString("data.parameters[0].key"))
                        .isEqualTo("pension.credit.limit.savings"),
                () -> assertThat(response.jsonPath().getString("data.parameters[0].type")).isEqualTo("MONEY"),
                () -> assertThat(response.jsonPath().getDouble("data.parameters[0].value"))
                        .isCloseTo(6000000, within(1e-9)),
                () -> assertThat(response.jsonPath().getString("data.parameters[0].asOf")).isEqualTo("2026-12-06"),
                () -> assertThat(response.jsonPath().getString("data.parameters[0].source")).isEqualTo("국세청"),
                () -> assertThat(response.jsonPath().getDouble("data.parameters[3].value"))
                        .isCloseTo(0.165, within(1e-9)),
                () -> assertThat(response.jsonPath().getList("data.texts")).hasSize(46),
                () -> assertThat(response.jsonPath().getString("data.texts.find { it.key == 'type.note' }.content"))
                        .isEqualTo("일반 정보이고 투자 권유가 아니에요. 가입은 각 금융회사에서 해요.")
        );
    }

    @DisplayName("판은 내용이 같으면 그대로이고, 행을 고치면 바뀐다.")
    @Test
    void whenRowChanges_thenVersionChanges() {
        String before = 투자_정보_판_조회_요청().jsonPath().getString("data.version");
        String again = 투자_정보_판_조회_요청().jsonPath().getString("data.version");
        String inDocument = 투자_정보_조회_요청().jsonPath().getString("data.version");

        jdbcTemplate.update(
                "update invest_parameter set number_value = 7000000 where param_key = 'pension.credit.limit.savings'");

        ExtractableResponse<Response> after = 투자_정보_조회_요청();

        assertAll(
                () -> assertThat(before).hasSize(16).isEqualTo(again).isEqualTo(inDocument),
                () -> assertThat(after.jsonPath().getString("data.version")).isNotEqualTo(before),
                () -> assertThat(after.jsonPath().getDouble("data.parameters[0].value"))
                        .isCloseTo(7000000, within(1e-9))
        );
    }

    @DisplayName("허용 범위를 벗어나게 고친 기준값은 내려 주지 않는다.")
    @Test
    void whenValueOutOfBounds_thenLeftOut() {
        jdbcTemplate.update(
                "update invest_parameter set number_value = 16.5 where param_key = 'pension.credit.rate.low-income'");

        ExtractableResponse<Response> response = 투자_정보_조회_요청();

        assertAll(
                () -> assertThat(response.jsonPath().getList("data.parameters")).hasSize(22),
                () -> assertThat(response.jsonPath().getList("data.parameters.key", String.class))
                        .doesNotContain("pension.credit.rate.low-income")
        );
    }

    @DisplayName("묶음 행을 더하면 다음 조회부터 그 묶음이 나온다.")
    @Test
    void whenGroupAdded_thenServed() {
        jdbcTemplate.update("insert into invest_group (code, label, hint, sort_order, create_time, update_time) "
                + "values ('GLOBAL', '해외 자산', '달러로 사는 자산', 5, now(), now())");

        assertThat(투자_정보_조회_요청().jsonPath().getList("data.groups.code", String.class))
                .containsExactly("SAFE", "POLICY", "TAX", "MARKET", "GLOBAL");
    }
}
