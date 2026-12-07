package com.moneyminder.domain.invest.product;

import com.moneyminder.AuthHelper;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import org.springframework.http.MediaType;

public class InvestProductTestHelper {

    private static final String URL = "/api/v1/invest-products";

    public static ExtractableResponse<Response> 상품_목록_조회_요청() {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken())
                .when()
                .get(URL)
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 상품_상세_조회_요청(String code) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken())
                .when()
                .get(URL + "/" + code)
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 토큰_없이_조회_요청(String path) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .when()
                .get(URL + path)
                .then()
                .log().all().extract();
    }
}
