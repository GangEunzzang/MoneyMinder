package com.moneyminder.domain.ledger.paymentmethod;

import static org.assertj.core.api.Assertions.assertThat;

import com.moneyminder.AuthHelper;
import com.moneyminder.ControllerTest;
import io.restassured.RestAssured;
import io.restassured.http.ContentType;
import io.restassured.response.ExtractableResponse;
import io.restassured.response.Response;
import io.restassured.specification.RequestSpecification;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

class PaymentMethodOwnerIsolationTest extends ControllerTest {

    private static final String PATH = "/api/v1/payment-methods";
    private static final Long OWNER_ID = 101L;
    private static final Long OTHER_ID = 202L;

    private long ownerMethodId;
    private long otherMethodId;

    @BeforeEach
    void setUpMethods() {
        ownerMethodId = 등록(OWNER_ID, "주인카드");
        otherMethodId = 등록(OTHER_ID, "남의카드");
    }

    @DisplayName("목록에는 내 결제수단만 나온다.")
    @Test
    void whenList_thenOnlyMine() {
        List<Integer> ownerIds = 목록(OWNER_ID).jsonPath().getList("data.paymentMethodId");
        List<Integer> otherIds = 목록(OTHER_ID).jsonPath().getList("data.paymentMethodId");

        assertThat(ownerIds).containsExactly((int) ownerMethodId);
        assertThat(otherIds).containsExactly((int) otherMethodId);
    }

    @DisplayName("남의 결제수단은 식별자를 알아도 읽지 못한다.")
    @Test
    void whenReadOthers_thenForbidden() {
        ExtractableResponse<Response> response = 요청(OTHER_ID).when().get(PATH + "/" + ownerMethodId)
                .then().extract();

        assertThat(response.statusCode()).isEqualTo(HttpStatus.FORBIDDEN.value());
        assertThat(response.jsonPath().getString("data.name")).isNull();
    }

    @DisplayName("남의 결제수단은 고치지 못하고 원래 값이 그대로 남는다.")
    @Test
    void whenUpdateOthers_thenForbiddenAndUnchanged() {
        int status = 요청(OTHER_ID)
                .body(Map.of("name", "가로챈카드", "kind", "CARD"))
                .when().put(PATH + "/" + ownerMethodId)
                .then().extract().statusCode();

        assertThat(status).isEqualTo(HttpStatus.FORBIDDEN.value());
        assertThat(목록(OWNER_ID).jsonPath().getList("data.name", String.class)).containsExactly("주인카드");
    }

    @DisplayName("남의 결제수단은 지우지 못한다.")
    @Test
    void whenDeleteOthers_thenForbiddenAndStillThere() {
        int status = 요청(OTHER_ID).when().delete(PATH + "/" + ownerMethodId)
                .then().extract().statusCode();

        assertThat(status).isEqualTo(HttpStatus.FORBIDDEN.value());
        assertThat(목록(OWNER_ID).jsonPath().getList("data.name", String.class)).containsExactly("주인카드");
    }

    @DisplayName("주인은 자기 결제수단을 읽고 고치고 지울 수 있다.")
    @Test
    void whenOwner_thenAllowed() {
        int read = 요청(OWNER_ID).when().get(PATH + "/" + ownerMethodId).then().extract().statusCode();
        int updated = 요청(OWNER_ID)
                .body(Map.of("name", "바꾼카드", "kind", "CARD"))
                .when().put(PATH + "/" + ownerMethodId)
                .then().extract().statusCode();
        int deleted = 요청(OWNER_ID).when().delete(PATH + "/" + ownerMethodId).then().extract().statusCode();

        assertThat(List.of(read, updated, deleted)).containsOnly(HttpStatus.OK.value());
        assertThat(목록(OWNER_ID).jsonPath().getList("data")).isEmpty();
        assertThat(목록(OTHER_ID).jsonPath().getList("data.name", String.class)).containsExactly("남의카드");
    }

    private long 등록(Long userId, String name) {
        return 요청(userId)
                .body(Map.of("name", name, "kind", "CARD"))
                .when().post(PATH)
                .then().statusCode(HttpStatus.OK.value())
                .extract().jsonPath().getLong("data.paymentMethodId");
    }

    private ExtractableResponse<Response> 목록(Long userId) {
        return 요청(userId).when().get(PATH).then().extract();
    }

    private RequestSpecification 요청(Long userId) {
        return RestAssured.given()
                .header("Authorization", "Bearer " + AuthHelper.getAccessToken(userId))
                .contentType(ContentType.JSON);
    }
}
