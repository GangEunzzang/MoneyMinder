package com.moneyminder.domain.ledger.category;

import com.moneyminder.AuthHelper;
import com.moneyminder.domain.ledger.category.adapter.in.web.dto.CategoryCreateReq;
import com.moneyminder.domain.ledger.category.adapter.in.web.dto.CategoryUpdateReq;
import io.restassured.RestAssured;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;

@Component
public class CategoryTestHelper {

    public static ExtractableResponse<Response> 카테고리_등록_요청(CategoryCreateReq request) {
        String accessToken = AuthHelper.getAccessToken();

        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + accessToken)
                .body(request)
                .when()
                .post("/api/v1/categories")
                .then()
                .log().all().extract();
    }

    public static CategoryCreateReq 카테고리_등록_요청_생성() {
        return CategoryCreateReq.builder()
                .categoryName("카테고리 이름")
                .categoryType("EXPENSE")
                .description("카테고리 설명")
                .icon("cafe")
                .color("peach")
                .build();
    }


    public static ExtractableResponse<Response> 카테고리_수정_요청(CategoryUpdateReq request) {
        String accessToken = AuthHelper.getAccessToken();

        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + accessToken)
                .body(request)
                .when()
                .put("/api/v1/categories/1")
                .then()
                .log().all().extract();
    }

    public static CategoryUpdateReq 카테고리_수정_요청_생성() {
        return CategoryUpdateReq.builder()
                                .categoryName("수정된 카테고리 이름")
                .categoryType("EXPENSE")
                .description("수정된 카테고리 설명")
                .icon("wallet")
                .color("mint")
                .build();
    }

    public static ExtractableResponse<Response> 카테고리_삭제_요청(long categoryId) {
        String accessToken = AuthHelper.getAccessToken();

        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + accessToken)
                .when()
                .delete("/api/v1/categories/" + categoryId)
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 카테고리_조회_요청(long categoryId) {
        String accessToken = AuthHelper.getAccessToken();

        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + accessToken)
                .when()
                .get("/api/v1/categories/" + categoryId)
                .then()
                .log().all().extract();
    }

    public static ExtractableResponse<Response> 카테고리_조회_요청_사용자() {
        String accessToken = AuthHelper.getAccessToken();

        return RestAssured.given().log().all()
                .contentType(MediaType.APPLICATION_JSON_VALUE)
                .header("Authorization", "Bearer " + accessToken)
                .when()
                .get("/api/v1/categories")
                .then()
                .log().all().extract();
    }
}
