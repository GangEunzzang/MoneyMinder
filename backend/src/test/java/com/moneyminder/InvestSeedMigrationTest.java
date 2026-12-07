package com.moneyminder;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

class InvestSeedMigrationTest {

    private static final String URL = "jdbc:h2:mem:flyway_invest_seed;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    @BeforeAll
    static void migrate() {
        Flyway.configure().dataSource(URL, "sa", "").locations("classpath:db/migration").load().migrate();
    }

    @DisplayName("상품 14개와 그 설명이 빠짐없이 들어간다.")
    @Test
    void seedsWholeCatalog() throws Exception {
        assertThat(count("invest_product")).isEqualTo(14);
        assertThat(count("invest_product_fact")).isEqualTo(68);
        assertThat(count("invest_product_note")).isEqualTo(50);
        assertThat(count("invest_product_faq")).isEqualTo(12);
        assertThat(count("invest_product_fact where product_code not in (select code from invest_product)")).isZero();
        assertThat(count("invest_product_note where product_code not in (select code from invest_product)")).isZero();
        assertThat(count("invest_product_faq where product_code not in (select code from invest_product)")).isZero();
    }

    @DisplayName("정책 상품 하나와 기준 금리 둘이 들어간다.")
    @Test
    void seedsPolicyAndRates() throws Exception {
        assertThat(count("policy_product where code = 'youth' and income_max = 75000000")).isEqualTo(1);
        assertThat(count("reference_rate")).isEqualTo(2);
        assertThat(count("reference_rate where code = 'BOK_BASE' and source like '한국은행%'")).isEqualTo(1);
        assertThat(count("reference_rate where code = 'DEPOSIT_NEW' and source is null")).isEqualTo(1);
    }

    @DisplayName("상품 묶음 넷 · 용어 15개 · 기준값 23개 · 문구 46개가 들어가고, 모든 상품이 있는 묶음을 가리킨다.")
    @Test
    void seedsContent() throws Exception {
        assertThat(count("invest_group")).isEqualTo(4);
        assertThat(count("invest_glossary_term")).isEqualTo(15);
        assertThat(count("invest_parameter")).isEqualTo(23);
        assertThat(count("invest_text")).isEqualTo(46);
        assertThat(count("invest_product where product_group not in (select code from invest_group)")).isZero();
        assertThat(count("invest_parameter where param_key = 'pension.credit.limit.total' and number_value = 9000000"))
                .isEqualTo(1);
        assertThat(count("invest_parameter where number_value < min_value or number_value > max_value")).isZero();
    }

    @DisplayName("V14 까지 올라가 있던 곳에 상품이 더 있어도 그대로 올라간다.")
    @Test
    void upgradesFromV14() throws Exception {
        String url = "jdbc:h2:mem:flyway_invest_upgrade;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").target("14").load().migrate();
        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            statement.execute("update invest_product set summary = '고친 설명' where code = 'isa'");
        }
        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement();
                ResultSet resultSet = statement.executeQuery(
                        "select product_group, summary from invest_product where code = 'isa'")) {
            resultSet.next();

            assertThat(resultSet.getString(1)).isEqualTo("TAX");
            assertThat(resultSet.getString(2)).isEqualTo("고친 설명");
        }
    }

    private int count(String from) throws Exception {
        try (Connection connection = DriverManager.getConnection(URL, "sa", "");
                Statement statement = connection.createStatement();
                ResultSet resultSet = statement.executeQuery("select count(*) from " + from)) {
            resultSet.next();

            return resultSet.getInt(1);
        }
    }
}
