package com.moneyminder.domain.policyproduct;

import com.moneyminder.AuthHelper;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import org.springframework.http.MediaType;

public class PolicyProductTestHelper {

    public static ExtractableResponse<Response> 자격_조회_요청(Long userId, String code) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .when()
                .get("/api/v1/policy-products/" + code + "/eligibility")
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 토큰_없이_자격_조회_요청(String code) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .when()
                .get("/api/v1/policy-products/" + code + "/eligibility")
                .then()
                .log().all().extract();
    }
}
