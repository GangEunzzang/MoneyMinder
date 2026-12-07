package com.moneyminder.domain.invest.market;

import com.moneyminder.AuthHelper;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import org.springframework.http.MediaType;

public class MarketTestHelper {

    private static final String URL = "/api/v1/market-indicators";

    public static ExtractableResponse<Response> 시장_지표_조회_요청() {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken())
                .when()
                .get(URL)
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 토큰_없이_시장_지표_조회_요청() {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .when()
                .get(URL)
                .then()
                .log().all().extract();
    }
}
