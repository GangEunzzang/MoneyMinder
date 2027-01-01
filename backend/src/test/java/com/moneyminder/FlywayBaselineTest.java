package com.moneyminder;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.time.YearMonth;
import java.util.ArrayList;
import java.util.List;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * 마이그레이션 SQL 은 운영 배포 때 처음 실행된다. 그때 문법이 틀리면 그대로 죽는다.
 * MySQL 컨테이너 없이도 최소한 실행은 되는지 여기서 확인한다.
 */
class FlywayBaselineTest {

    private static final String H2_MYSQL_MODE =
            "jdbc:h2:mem:flyway_baseline;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

    @DisplayName("baseline 이 실행되고 테이블 넷을 만든다.")
    @Test
    void baselineCreatesAllTables() throws Exception {
        Flyway.configure()
                .dataSource(H2_MYSQL_MODE, "sa", "")
                .locations("classpath:db/migration")
                .load()
                .migrate();

        assertThat(tableNames()).contains("users", "category", "account_book", "budget");
    }

    @DisplayName("주인 이메일이 사용자 식별자로 옮겨지고 주인을 알 수 없는 행은 지워진다.")
    @Test
    void ownerEmailBecomesUserId() throws Exception {
        String url = "jdbc:h2:mem:flyway_owner_user_id;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").target("5").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            statement.execute("insert into users (id, email, name, create_time, update_time) values "
                    + "(11, 'a@moneyminder.com', 'A', now(), now()), (22, 'b@moneyminder.com', 'B', now(), now())");
            statement.execute("insert into category (category_code, category_name, user_email, is_custom) values "
                    + "('DC001', '급여', 'DEFAULT_CATEGORY', false), ('CC1', '내것', 'b@moneyminder.com', true), "
                    + "('CC2', '주인없음', 'gone@moneyminder.com', true)");
            statement.execute("insert into account_book (user_email, memo, create_time, update_time) values "
                    + "('a@moneyminder.com', 'A1', now(), now()), ('b@moneyminder.com', 'B1', now(), now()), "
                    + "('gone@moneyminder.com', 'X', now(), now())");
            for (String table : List.of("payment_method", "recurring", "mission", "device_token", "budget")) {
                statement.execute(insertOwnedRow(table, "b@moneyminder.com", 1));
                statement.execute(insertOwnedRow(table, "gone@moneyminder.com", 2));
            }
        }

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            assertThat(rows(statement, "select memo, user_id from account_book order by memo"))
                    .containsExactly("A1=11", "B1=22");
            assertThat(rows(statement, "select category_code, user_id from category order by category_code"))
                    .containsExactly("CC1=22", "DC001=0");
            for (String table : List.of("payment_method", "recurring", "mission", "device_token", "budget")) {
                assertThat(rows(statement, "select 'owner', user_id from " + table)).as(table)
                        .containsExactly("owner=22");
            }
            for (String table : List.of("category", "account_book", "budget", "payment_method", "recurring",
                    "mission", "device_token")) {
                assertThat(rows(statement, "select column_name, is_nullable from information_schema.columns "
                        + "where lower(table_name) = '" + table + "' and lower(column_name) in ('user_id', 'user_email')"))
                        .as(table)
                        .containsExactly("user_id=NO");
            }
        }
    }

    @DisplayName("제공자 식별자 컬럼이 붙어도 있던 회원은 남고, 같은 제공자 계정은 한 회원만 가질 수 있다.")
    @Test
    void providerIdKeepsExistingUsers() throws Exception {
        String url = "jdbc:h2:mem:flyway_provider_id;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").target("13").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            statement.execute("insert into users (id, email, name, social_type, create_time, update_time) values "
                    + "(11, 'mail@moneyminder.com', 'A', 'NORMAL', now(), now()), "
                    + "(22, 'google@moneyminder.com', 'B', 'GOOGLE', now(), now()), "
                    + "(33, 'google2@moneyminder.com', 'C', 'GOOGLE', now(), now())");
        }

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            assertThat(rows(statement, "select email, provider_id from users order by id"))
                    .containsExactly("mail@moneyminder.com=null", "google@moneyminder.com=null",
                            "google2@moneyminder.com=null");

            statement.execute("update users set provider_id = 'g-1' where id = 22");
            assertThatThrownBy(() -> statement.execute("update users set provider_id = 'g-1' where id = 33"))
                    .isInstanceOf(SQLException.class);
        }
    }

    @DisplayName("Apple 가입자를 받고, Apple 리프레시 토큰은 회원마다 하나다.")
    @Test
    void appleSocialTypeAndCredential() throws Exception {
        String url = "jdbc:h2:mem:flyway_apple;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            statement.execute("insert into users (id, email, name, social_type, provider_id, create_time, update_time) "
                    + "values (11, 'a@privaterelay.appleid.com', 'A', 'APPLE', 'apple-sub', now(), now())");
            statement.execute("insert into apple_credential (user_id, refresh_token, create_time, update_time) "
                    + "values (11, 'r1', now(), now())");

            assertThat(rows(statement, "select email, social_type from users"))
                    .containsExactly("a@privaterelay.appleid.com=APPLE");
            assertThatThrownBy(() -> statement.execute("insert into apple_credential (user_id, refresh_token, "
                    + "create_time, update_time) values (11, 'r2', now(), now())"))
                    .isInstanceOf(SQLException.class);
        }
    }

    @DisplayName("있던 고정지출은 지난달부터 세고, 있던 자동기록에는 어느 고정지출의 몇 월 것인지가 붙는다.")
    @Test
    void recurringOccurrenceLabelsExistingRows() throws Exception {
        String url = "jdbc:h2:mem:flyway_occurrence;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").target("27").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            statement.execute("insert into recurring (id, user_id, name, amount, cycle_day, auto_record, "
                    + "remind_before_days, create_time, update_time) values "
                    + "(5, 11, 'rent', 1000, 1, true, 3, '2020-01-01', now()), "
                    + "(6, 11, 'twin', 1000, 1, true, 3, now(), now()), (7, 11, 'twin', 1000, 1, true, 3, now(), now())");
            statement.execute("insert into account_book (user_id, memo, merchant, source, transaction_date, "
                    + "auto_recorded, create_time, update_time) values "
                    + "(11, 'a', 'rent', 'RECURRING', '2026-11-01', true, now(), now()), "
                    + "(11, 'b', 'rent', 'RECURRING', '2026-11-01', true, now(), now()), "
                    + "(11, 'c', 'rent', 'RECURRING', '2026-12-01', true, now(), now()), "
                    + "(11, 'd', 'rent', 'MANUAL', '2026-12-01', false, now(), now()), "
                    + "(11, 'e', 'twin', 'RECURRING', '2026-12-01', true, now(), now())");
        }

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            assertThat(rows(statement, "select memo, capture_key from account_book order by memo"))
                    .containsExactly("a=r1.5.2026-11", "b=null", "c=r1.5.2026-12", "d=null", "e=null");
            assertThat(rows(statement, "select name, record_from from recurring where id < 7 order by id"))
                    .containsExactly("rent=" + YearMonth.now().minusMonths(1), "twin=" + YearMonth.now());
        }
    }

    @DisplayName("캡처 컬럼이 붙어도 있던 거래는 남고, 고정지출 자동기록은 출처가 RECURRING 으로 채워진다.")
    @Test
    void captureColumnsKeepExistingRows() throws Exception {
        String url = "jdbc:h2:mem:flyway_capture;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").target("7").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            statement.execute("insert into account_book (user_id, memo, auto_recorded, create_time, update_time) values "
                    + "(11, 'hand', false, now(), now()), (11, 'auto', true, now(), now()), "
                    + "(22, 'other', false, now(), now())");
            statement.execute("insert into payment_method (user_id, name, kind, sort_order, create_time, update_time) "
                    + "values (11, 'card', 'CARD', 0, now(), now()), (11, 'cash', 'CASH', 1, now(), now())");
        }

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            assertThat(rows(statement, "select memo, source from account_book order by memo"))
                    .containsExactly("auto=RECURRING", "hand=MANUAL", "other=MANUAL");
            assertThat(rows(statement, "select memo, needs_review from account_book where capture_key is null "
                    + "and occurred_at is null order by memo")).hasSize(3);
            assertThat(rows(statement, "select name, capture_alias from payment_method order by name"))
                    .containsExactly("card=null", "cash=null");

            statement.execute("update account_book set capture_key = 'k' where memo = 'hand'");
            statement.execute("update account_book set capture_key = 'k' where memo = 'other'");
            assertThatThrownBy(() -> statement.execute("update account_book set capture_key = 'k' where memo = 'auto'"))
                    .isInstanceOf(SQLException.class);
            statement.execute("update payment_method set capture_alias = 'a' where name = 'card'");
            assertThatThrownBy(() -> statement.execute("update payment_method set capture_alias = 'a' where name = 'cash'"))
                    .isInstanceOf(SQLException.class);
        }
    }

    @DisplayName("겹친 예산·미션은 가장 나중 것만 남고, 그 뒤로는 총액 예산을 포함해 겹쳐 넣을 수 없다.")
    @Test
    void duplicatesCollapseToNewestAndStayUnique() throws Exception {
        String url = "jdbc:h2:mem:flyway_unique;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").target("10").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            statement.execute("insert into budget (id, user_id, budget_year, budget_month, amount, category_code, "
                    + "create_time, update_time) values "
                    + "(1, 11, 2026, 8, 100, null, now(), now()), (2, 11, 2026, 8, 200, null, now(), now()), "
                    + "(3, 11, 2026, 8, 300, 'C1', now(), now()), (4, 11, 2026, 8, 400, 'C1', now(), now()), "
                    + "(5, 11, 2026, 8, 500, 'C2', now(), now()), (6, 11, 2026, 9, 600, null, now(), now()), "
                    + "(7, 22, 2026, 8, 700, null, now(), now())");
            statement.execute("insert into mission (id, user_id, mission_code, target, period, status, "
                    + "create_time, update_time) values "
                    + "(1, 11, 'no-spend', 1, 'WEEK', 'STOPPED', now(), now()), "
                    + "(2, 11, 'no-spend', 2, 'WEEK', 'ACTIVE', now(), now()), "
                    + "(3, 11, 'coffee', 3, 'WEEK', 'ACTIVE', now(), now()), "
                    + "(4, 22, 'no-spend', 4, 'WEEK', 'ACTIVE', now(), now())");
        }

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            assertThat(rows(statement, "select id, amount from budget order by id"))
                    .containsExactly("2=200", "4=400", "5=500", "6=600", "7=700");
            assertThat(rows(statement, "select id, target from mission order by id"))
                    .containsExactly("2=2", "3=3", "4=4");

            assertThatThrownBy(() -> statement.execute("insert into budget (user_id, budget_year, budget_month, "
                    + "amount, category_code, create_time, update_time) values (11, 2026, 8, 1, null, now(), now())"))
                    .isInstanceOf(SQLException.class);
            assertThatThrownBy(() -> statement.execute("insert into budget (user_id, budget_year, budget_month, "
                    + "amount, category_code, create_time, update_time) values (11, 2026, 8, 1, 'C2', now(), now())"))
                    .isInstanceOf(SQLException.class);
            assertThatThrownBy(() -> statement.execute("insert into mission (user_id, mission_code, target, period, "
                    + "status, create_time, update_time) values (11, 'coffee', 1, 'WEEK', 'ACTIVE', now(), now())"))
                    .isInstanceOf(SQLException.class);
            statement.execute("insert into budget (user_id, budget_year, budget_month, amount, category_code, "
                    + "create_time, update_time) values (11, 2026, 10, 1, null, now(), now())");
        }
    }

    private String insertOwnedRow(String table, String email, int seq) {
        return switch (table) {
            case "payment_method" -> "insert into payment_method (user_email, name, kind, create_time, update_time) "
                    + "values ('" + email + "', '카드', 'CARD', now(), now())";
            case "recurring" -> "insert into recurring (user_email, name, cycle_day, create_time, update_time) "
                    + "values ('" + email + "', '구독', 1, now(), now())";
            case "mission" -> "insert into mission (user_email, mission_code, period, status, create_time, update_time) "
                    + "values ('" + email + "', 'no-spend', 'WEEK', 'ACTIVE', now(), now())";
            case "device_token" -> "insert into device_token (user_email, token, platform, create_time, update_time) "
                    + "values ('" + email + "', 'token-" + seq + "', 'IOS', now(), now())";
            default -> "insert into budget (user_email, budget_year, budget_month, create_time, update_time) "
                    + "values ('" + email + "', 2026, 1, now(), now())";
        };
    }

    @DisplayName("앱 버전 정책은 플랫폼마다 한 행으로 들어가고, 지금 버전에서는 아무것도 띄우지 않는다.")
    @Test
    void appVersionPolicySeededPerPlatform() throws Exception {
        String url = "jdbc:h2:mem:flyway_app_version;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            assertThat(rows(statement, "select platform, min_supported_version from app_version_policy order by platform"))
                    .containsExactly("ANDROID=1.0.0", "IOS=1.0.0");
            assertThat(rows(statement, "select platform, latest_version from app_version_policy order by platform"))
                    .containsExactly("ANDROID=1.0.0", "IOS=1.0.0");
            assertThatThrownBy(() -> statement.execute("insert into app_version_policy (platform, "
                    + "min_supported_version, latest_version, create_time, update_time) "
                    + "values ('IOS', '1.0.0', '1.0.0', now(), now())")).isInstanceOf(SQLException.class);
        }
    }

    @DisplayName("공유 그룹 표가 생기고, 한 사람은 한 그룹에 한 번만 · 같은 초대 토큰은 한 번만 들어간다.")
    @Test
    void shareGroupTables() throws Exception {
        String url = "jdbc:h2:mem:flyway_share_group;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").target("20").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            statement.execute("insert into users (id, email, name, create_time, update_time) values "
                    + "(11, 'a@moneyminder.com', 'A', now(), now())");
        }

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            assertThat(rows(statement, "select email, nickname from users")).containsExactly("a@moneyminder.com=null");

            statement.execute("insert into share_group (id, name, created_by, create_time, update_time) "
                    + "values (1, '우리집', 11, now(), now())");
            assertThat(rows(statement, "select name, is_deleted from share_group")).containsExactly("우리집=FALSE");

            statement.execute("insert into share_group_member (group_id, user_id, role, joined_at, create_time, "
                    + "update_time) values (1, 11, 'ADMIN', now(), now(), now())");
            assertThatThrownBy(() -> statement.execute("insert into share_group_member (group_id, user_id, role, "
                    + "joined_at, create_time, update_time) values (1, 11, 'MEMBER', now(), now(), now())"))
                    .isInstanceOf(SQLException.class);

            statement.execute("insert into share_group_invite (group_id, token_hash, created_by, expires_at, "
                    + "create_time, update_time) values (1, '" + "a".repeat(64) + "', 11, now(), now(), now())");
            assertThat(rows(statement, "select group_id, revoked from share_group_invite"))
                    .containsExactly("1=FALSE");
            assertThatThrownBy(() -> statement.execute("insert into share_group_invite (group_id, token_hash, "
                    + "created_by, expires_at, create_time, update_time) values (1, '" + "a".repeat(64)
                    + "', 11, now(), now(), now())")).isInstanceOf(SQLException.class);
        }
    }

    @DisplayName("앱 기본 카테고리를 사용자 카테고리로 올린 것은 기본 카테고리로 합쳐지고, 기록 · 예산 · 고정지출이 따라온다.")
    @Test
    void appDefaultCopiesMergeIntoDefaults() throws Exception {
        String url = "jdbc:h2:mem:flyway_app_default;MODE=MySQL;DATABASE_TO_LOWER=TRUE;DB_CLOSE_DELAY=-1";

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").target("24").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            statement.execute("insert into category (category_code, category_name, category_type, description, "
                    + "user_id, is_custom) values "
                    + "('DC001', '급여', '001', '급여', 0, false), ('DC006', '식비', '002', '식비', 0, false), "
                    + "('DC007', '교통비', '002', '교통비', 0, false), "
                    + "('CC1', '식비', '002', '식비', 11, true), ('CC2', '카페·간식', '002', '카페·간식', 11, true), "
                    + "('CC3', '밥값', '002', '밥값', 11, true), ('CC4', '수입', '001', '수입', 11, true), "
                    + "('CC5', '반려동물', '002', '반려동물', 11, true), ('CC6', '식비', '002', '식비', 22, true)");
            statement.execute("insert into account_book (user_id, category_code, memo, create_time, update_time) values "
                    + "(11, 'CC1', 'food', now(), now()), (11, 'CC2', 'cafe', now(), now()), "
                    + "(11, 'CC3', 'renamed', now(), now()), (11, 'CC4', 'income', now(), now()), "
                    + "(11, 'CC5', 'pet', now(), now()), (22, 'CC6', 'other', now(), now())");
            statement.execute("insert into recurring (user_id, name, cycle_day, category_code, create_time, update_time) "
                    + "values (11, 'coffee', 1, 'CC2', now(), now())");
            statement.execute("insert into budget (id, user_id, budget_year, budget_month, amount, category_code, "
                    + "create_time, update_time) values "
                    + "(1, 11, 2026, 12, 100, 'DC006', now(), now()), (2, 11, 2026, 12, 200, 'CC1', now(), now()), "
                    + "(3, 11, 2026, 12, 300, null, now(), now()), (4, 11, 2026, 12, 400, 'CC2', now(), now())");
        }

        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").load().migrate();

        try (Connection connection = DriverManager.getConnection(url, "sa", "");
                Statement statement = connection.createStatement()) {
            assertThat(rows(statement, "select memo, category_code from account_book order by memo"))
                    .containsExactly("cafe=DC018", "food=DC006", "income=DC001", "other=DC006", "pet=CC5",
                            "renamed=CC3");
            assertThat(rows(statement, "select name, category_code from recurring")).containsExactly("coffee=DC018");
            assertThat(rows(statement, "select amount, category_code from budget order by id"))
                    .containsExactly("200=DC006", "300=null", "400=DC018");
            assertThat(rows(statement, "select category_code, is_deleted from category where is_custom = true "
                    + "order by category_code"))
                    .containsExactly("CC1=TRUE", "CC2=TRUE", "CC3=FALSE", "CC4=TRUE", "CC5=FALSE", "CC6=TRUE");
            assertThat(rows(statement, "select category_code, category_name from category where is_custom = false "
                    + "order by category_code"))
                    .containsExactly("DC001=수입", "DC006=식비", "DC007=교통");
            assertThat(rows(statement, "select table_name, table_schema from information_schema.tables "
                    + "where lower(table_name) in ('category_merge', 'category_app_default')")).isEmpty();
        }
    }

    private List<String> rows(Statement statement, String sql) throws Exception {
        List<String> rows = new ArrayList<>();

        try (ResultSet resultSet = statement.executeQuery(sql)) {
            while (resultSet.next()) {
                rows.add(resultSet.getString(1) + "=" + resultSet.getString(2));
            }
        }

        return rows;
    }

    private List<String> tableNames() throws Exception {
        List<String> names = new ArrayList<>();

        try (Connection connection = DriverManager.getConnection(H2_MYSQL_MODE, "sa", "");
                Statement statement = connection.createStatement();
                ResultSet resultSet = statement.executeQuery(
                        "select table_name from information_schema.tables "
                                + "where upper(table_schema) = 'PUBLIC'")) {

            while (resultSet.next()) {
                names.add(resultSet.getString(1).toLowerCase());
            }
        }

        return names;
    }
}
