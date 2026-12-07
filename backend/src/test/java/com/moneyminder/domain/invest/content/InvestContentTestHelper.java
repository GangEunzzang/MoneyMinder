package com.moneyminder.domain.invest.content;

import com.moneyminder.AuthHelper;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import org.springframework.http.MediaType;

public class InvestContentTestHelper {

    private static final String URL = "/api/v1/invest-contents";

    public static ExtractableResponse<Response> 투자_정보_조회_요청() {
        return 조회_요청("");
    }

    public static ExtractableResponse<Response> 투자_정보_판_조회_요청() {
        return 조회_요청("/version");
    }

    public static ExtractableResponse<Response> 토큰_없이_조회_요청(String path) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .when()
                .get(URL + path)
                .then()
                .log().all().extract();
    }

    private static ExtractableResponse<Response> 조회_요청(String path) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken())
                .when()
                .get(URL + path)
                .then()
                .log().all().extract();
    }
}
