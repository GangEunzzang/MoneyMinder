package com.moneyminder.domain.invest.product;

import static com.moneyminder.domain.invest.product.InvestProductTestHelper.*;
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

public class InvestProductControllerTest extends ControllerTest {

    @Autowired
    private SeedData seedData;

    @BeforeEach
    void seed() {
        seedData.loadInvestSeed();
    }

    @DisplayName("토큰이 없으면 목록도 상세도 401 을 준다.")
    @Test
    void whenNoToken_thenUnauthorized() {
        assertAll(
                () -> assertThat(토큰_없이_조회_요청("").statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value()),
                () -> assertThat(토큰_없이_조회_요청("/isa").statusCode()).isEqualTo(HttpStatus.UNAUTHORIZED.value())
        );
    }

    @DisplayName("상품 14개를 정해 둔 순서대로 돌려준다.")
    @Test
    void whenGetAll_thenFourteenInOrder() {
        ExtractableResponse<Response> response = 상품_목록_조회_요청();

        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getList("data.code", String.class)).containsExactly(
                        "parking", "cma", "deposit", "youth", "housing", "pension", "irp", "isa", "etf-kr",
                        "etf-global", "stock", "bond", "gold", "crypto"),
                () -> assertThat(response.jsonPath().getMap("data[0]")).containsOnlyKeys(
                        "code", "group", "name", "icon", "summary", "riskGrade", "lockText", "detailType"),
                () -> assertThat(response.jsonPath().getString("data[0].group")).isEqualTo("SAFE"),
                () -> assertThat(response.jsonPath().getString("data[0].name")).isEqualTo("파킹통장"),
                () -> assertThat(response.jsonPath().getString("data[0].icon")).isEqualTo("wallet"),
                () -> assertThat(response.jsonPath().getString("data[0].summary"))
                        .isEqualTo("하루만 맡겨도 이자가 붙는 입출금 통장이에요"),
                () -> assertThat(response.jsonPath().getString("data[0].riskGrade")).isEqualTo("NONE"),
                () -> assertThat(response.jsonPath().getString("data[0].lockText")).isEqualTo("언제든 뺄 수 있어요"),
                () -> assertThat(response.jsonPath().getString("data[0].detailType")).isEqualTo("GENERIC"),
                () -> assertThat(response.jsonPath().getString("data[1].riskGrade")).isEqualTo("6"),
                () -> assertThat(response.jsonPath().getString("data[3].group")).isEqualTo("POLICY"),
                () -> assertThat(response.jsonPath().getString("data[3].detailType")).isEqualTo("POLICY"),
                () -> assertThat(response.jsonPath().getString("data[5].riskGrade")).isEqualTo("VARIES"),
                () -> assertThat(response.jsonPath().getString("data[7].group")).isEqualTo("TAX"),
                () -> assertThat(response.jsonPath().getString("data[10].riskGrade")).isEqualTo("1"),
                () -> assertThat(response.jsonPath().getString("data[13].group")).isEqualTo("MARKET"),
                () -> assertThat(response.jsonPath().getString("data[13].riskGrade")).isEqualTo("UNGRADED")
        );
    }

    @DisplayName("상세는 목록 값에 사실 · 맞는 경우 · 주의 · 질문 · 출처 · 계산 범위를 더해 준다.")
    @Test
    void whenGetByCode_thenDetail() {
        ExtractableResponse<Response> response = 상품_상세_조회_요청("isa");

        assertAll(
                () -> assertThat(response.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(response.jsonPath().getString("data.code")).isEqualTo("isa"),
                () -> assertThat(response.jsonPath().getString("data.group")).isEqualTo("TAX"),
                () -> assertThat(response.jsonPath().getString("data.name")).isEqualTo("ISA"),
                () -> assertThat(response.jsonPath().getString("data.riskGrade")).isEqualTo("VARIES"),
                () -> assertThat(response.jsonPath().getString("data.lockText")).isEqualTo("3년"),
                () -> assertThat(response.jsonPath().getString("data.detailType")).isEqualTo("GENERIC"),
                () -> assertThat(response.jsonPath().getList("data.facts.label", String.class)).containsExactly(
                        "넣는 한도", "세금 없는 수익", "서민형", "넘는 수익", "3년 전에 해지하면", "가입하는 곳"),
                () -> assertThat(response.jsonPath().getString("data.facts[0].value")).isEqualTo("연 2,000만원 · 총 1억원"),
                () -> assertThat(response.jsonPath().getList("data.goods", String.class)).containsExactly(
                        "3년 넘게 굴릴 돈", "국내 상장 해외 ETF 처럼 수익에 15.4%가 붙는 상품을 살 때"),
                () -> assertThat(response.jsonPath().getList("data.cautions", String.class)).containsExactly(
                        "못 채운 한도는 다음 해로 넘어가요", "담은 상품이 펀드 · ETF 면 원금을 잃을 수 있어요"),
                () -> assertThat(response.jsonPath().getList("data.faqs.question", String.class)).containsExactly(
                        "한도가 4,000만원으로 올랐다던데요?", "2027년에 새로 생기는 ISA 는요?"),
                () -> assertThat(response.jsonPath().getString("data.faqs[0].answer"))
                        .isEqualTo("아니에요. 한도를 올리는 법안은 통과되지 않았고 연 2,000만원 그대로예요."),
                () -> assertThat(response.jsonPath().getString("data.source"))
                        .isEqualTo("조세특례제한법 · 2026년 12월 2일 국회 통과 내용 반영"),
                () -> assertThat(response.jsonPath().getString("data.asOf")).isEqualTo("2026-12-06"),
                () -> assertThat(response.jsonPath().getString("data.calcType")).isEqualTo("ACCUMULATE"),
                () -> assertThat(response.jsonPath().getDouble("data.rangeLow")).isCloseTo(0.02, within(1e-9)),
                () -> assertThat(response.jsonPath().getDouble("data.rangeHigh")).isCloseTo(0.07, within(1e-9))
        );
    }

    @DisplayName("가정 수익률은 음수일 수 있다.")
    @Test
    void whenRangeIsNegative_thenKept() {
        ExtractableResponse<Response> response = 상품_상세_조회_요청("etf-kr");

        assertAll(
                () -> assertThat(response.jsonPath().getDouble("data.rangeLow")).isCloseTo(-0.01, within(1e-9)),
                () -> assertThat(response.jsonPath().getDouble("data.rangeHigh")).isCloseTo(0.09, within(1e-9)),
                () -> assertThat(response.jsonPath().getString("data.riskGrade")).isEqualTo("2")
        );
    }

    @DisplayName("계산기가 없는 상품은 범위가 null 이고, 설명이 없는 상품은 빈 목록을 준다.")
    @Test
    void whenNoCalcOrNoDetail_thenNullAndEmpty() {
        ExtractableResponse<Response> pension = 상품_상세_조회_요청("pension");
        ExtractableResponse<Response> youth = 상품_상세_조회_요청("youth");

        assertAll(
                () -> assertThat(pension.jsonPath().getString("data.calcType")).isEqualTo("REFUND"),
                () -> assertThat(pension.jsonPath().getMap("data")).containsKeys("rangeLow", "rangeHigh"),
                () -> assertThat(pension.jsonPath().<Object>get("data.rangeLow")).isNull(),
                () -> assertThat(pension.jsonPath().<Object>get("data.rangeHigh")).isNull(),
                () -> assertThat(youth.statusCode()).isEqualTo(HttpStatus.OK.value()),
                () -> assertThat(youth.jsonPath().getString("data.detailType")).isEqualTo("POLICY"),
                () -> assertThat(youth.jsonPath().getString("data.calcType")).isEqualTo("NONE"),
                () -> assertThat(youth.jsonPath().getList("data.facts")).isEmpty(),
                () -> assertThat(youth.jsonPath().getList("data.goods")).isEmpty(),
                () -> assertThat(youth.jsonPath().getList("data.cautions")).isEmpty(),
                () -> assertThat(youth.jsonPath().getList("data.faqs")).isEmpty()
        );
    }

    @DisplayName("없는 상품 코드는 404 를 준다.")
    @Test
    void whenUnknownCode_thenNotFound() {
        ExtractableResponse<Response> response = 상품_상세_조회_요청("nothing");

        assertThat(response.statusCode()).isEqualTo(HttpStatus.NOT_FOUND.value());
    }
}
