package com.moneyminder.domain.invest.surplus;

import com.moneyminder.AuthHelper;
import com.moneyminder.domain.ledger.accountbook.domain.AccountBook;
import com.moneyminder.domain.ledger.accountbook.domain.type.TransactionType;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import java.math.BigInteger;
import java.time.YearMonth;
import org.springframework.http.MediaType;

public class SurplusTestHelper {

    public static ExtractableResponse<Response> 여유자금_조회_요청(Long userId) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .when()
                .get("/api/v1/surpluses")
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 여유자금_조회_요청(Long userId, int months) {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .param("months", months)
                .when()
                .get("/api/v1/surpluses")
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 토큰_없이_여유자금_조회_요청() {
        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .when()
                .get("/api/v1/surpluses")
                .then()
                .log().all().extract();
    }

    public static AccountBook 거래_생성(Long userId, TransactionType type, YearMonth month, long amount) {
        return AccountBook.builder()
                .userId(userId)
                .categoryCode("SURPLUS_TEST")
                .transactionType(type)
                .amount(BigInteger.valueOf(amount))
                .transactionDate(month.atDay(15))
                .build();
    }
}
