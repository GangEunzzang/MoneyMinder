package com.moneyminder.domain.invest.plan;

import com.moneyminder.AuthHelper;
import com.moneyminder.domain.invest.plan.adapter.in.web.dto.SavingsPlanPatchReq;
import com.moneyminder.domain.invest.plan.adapter.in.web.dto.SavingsPlanSaveReq;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.time.Year;
import java.util.List;
import org.springframework.http.MediaType;

public class SavingsPlanTestHelper {

    private static final String URL = "/api/v1/savings-plans";

    public static SavingsPlanSaveReq.SavingsPlanSaveReqBuilder 계획_저장_요청_빌더() {
        return SavingsPlanSaveReq.builder()
                .emergencyMonths(4)
                .emergencySaved(1_500_000L)
                .portfolioType("GROWTH")
                .pensionPaid(3_000_000L)
                .pensionYear(Year.now().getValue())
                .allocations(List.of(배분("pension", "연금저축", 500_000), 배분("isa", "ISA", 300_000),
                        배분("etf-global", "해외 지수 ETF", 200_000)));
    }

    public static SavingsPlanSaveReq.Allocation 배분(String productCode, String label, long amount) {
        return SavingsPlanSaveReq.Allocation.builder().productCode(productCode).label(label).amount(amount).build();
    }

    public static ExtractableResponse<Response> 계획_저장_요청(Long userId, SavingsPlanSaveReq request) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .body(request)
                .when()
                .put(URL)
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 계획_부분_수정_요청(Long userId, SavingsPlanPatchReq request) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .body(request)
                .when()
                .patch(URL)
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 계획_조회_요청(Long userId) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .when()
                .get(URL)
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 토큰_없이_계획_조회_요청() {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .when()
                .get(URL)
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 토큰_없이_계획_저장_요청(SavingsPlanSaveReq request) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .body(request)
                .when()
                .put(URL)
                .then()
                .log().all().extract();
    }
}
