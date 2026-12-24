package com.moneyminder.global;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.util.List;
import java.util.Objects;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.PropertySource;
import org.springframework.core.io.FileSystemResource;

/**
 * 테스트는 src/test 의 application.yml 로 뜬다. 배포 때 쓰이는 설정 파일은 여기서 직접 읽어 확인한다.
 */
class ProductionConfigTest {

    private static final String MAIN_RESOURCES = "src/main/resources/";

    @DisplayName("배포 설정의 health 는 메일 서버를 보지 않는다.")
    @Test
    void mailHealthIsOff() throws IOException {
        assertThat(valueOf("application.yml", "management.health.mail.enabled")).isEqualTo("false");
    }

    @DisplayName("메일 계정과 Slack 웹훅이 없어도 설정이 풀린다.")
    @Test
    void optionalSecretsHaveEmptyDefaults() throws IOException {
        assertThat(valueOf("application.yml", "spring.mail.username")).isEqualTo("${MAIL_USER_NAME:}");
        assertThat(valueOf("application.yml", "spring.mail.password")).isEqualTo("${MAIL_PASSWORD:}");
        assertThat(valueOf("application-dev.yml", "slack.webhook-url")).isEqualTo("${SLACK_WEBHOOK_URL:}");
    }

    @DisplayName("배포 프로필은 스키마를 고치지 않고 검증만 하며, 이미 있는 DB 는 V1 을 기준선으로 삼는다.")
    @Test
    void devProfileValidatesSchemaAndBaselines() throws IOException {
        assertThat(valueOf("application-dev.yml", "spring.jpa.hibernate.ddl-auto")).isEqualTo("validate");
        assertThat(valueOf("application-dev.yml", "spring.flyway.baseline-on-migrate")).isEqualTo("true");
        assertThat(valueOf("application-dev.yml", "spring.flyway.baseline-version")).isEqualTo("1");
    }

    @DisplayName("배포 서버는 SQL 에 채운 값을 로그로 남기지 않고, 상태 확인 말고는 밖에 열지 않는다.")
    @Test
    void sqlValuesAndMetricsStayInside() throws IOException {
        assertThat(valueOf("application-dev.yml", "decorator.datasource.enabled")).isEqualTo("false");
        assertThat(valueOf("application.yml", "management.endpoints.web.exposure.include")).isEqualTo("health");
    }

    @DisplayName("앱 스킴은 기본 허용 목록에 있고, 목록은 환경변수로 바꿀 수 있다.")
    @Test
    void redirectUrisAreOverridable() throws IOException {
        assertThat(valueOf("application-oauth2.yml", "auth.oauth2.authorizedRedirectUris"))
                .startsWith("${AUTH_AUTHORIZED_REDIRECT_URIS:moneyminder://oauth,");
        assertThat(valueOf("application-oauth2.yml", "auth.cors.allowed-origins"))
                .startsWith("${AUTH_CORS_ALLOWED_ORIGINS:");
    }

    private String valueOf(String file, String key) throws IOException {
        List<PropertySource<?>> documents =
                new YamlPropertySourceLoader().load(file, new FileSystemResource(MAIN_RESOURCES + file));

        return documents.stream()
                .map(document -> document.getProperty(key))
                .filter(Objects::nonNull)
                .map(String::valueOf)
                .findFirst()
                .orElse(null);
    }
}
