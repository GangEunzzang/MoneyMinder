package com.moneyminder.domain.invest.profile;

import com.moneyminder.AuthHelper;
import com.moneyminder.domain.invest.profile.adapter.in.web.dto.InvestProfilePatchReq;
import com.moneyminder.domain.invest.profile.adapter.in.web.dto.InvestProfileSaveReq;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import org.springframework.http.MediaType;

public class InvestProfileTestHelper {

    private static final String URL = "/api/v1/invest-profiles";

    public static InvestProfileSaveReq 프로필_저장_요청_생성(int birthYear, long annualSalary, String workType) {
        return InvestProfileSaveReq.builder()
                .birthYear(birthYear)
                .annualSalary(annualSalary)
                .workType(workType)
                .homeless(true)
                .build();
    }

    public static ExtractableResponse<Response> 프로필_저장_요청(Long userId, InvestProfileSaveReq request) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .body(request)
                .when()
                .put(URL)
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 프로필_부분_수정_요청(Long userId, InvestProfilePatchReq request) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .body(request)
                .when()
                .patch(URL)
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 프로필_조회_요청(Long userId) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .when()
                .get(URL)
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 토큰_없이_프로필_조회_요청() {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .when()
                .get(URL)
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 토큰_없이_프로필_저장_요청(InvestProfileSaveReq request) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .body(request)
                .when()
                .put(URL)
                .then()
                .log().all().extract();
    }
}
