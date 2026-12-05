package com.moneyminder;

import javax.sql.DataSource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.datasource.init.ResourceDatabasePopulator;
import org.springframework.stereotype.Component;

/**
 * 테스트는 Flyway 를 끄고 엔티티로 스키마를 만들어 시드가 없다.
 * 운영에 들어가는 시드 SQL 을 그대로 읽어 넣어, 엔티티와 시드가 어긋나면 테스트에서 먼저 깨지게 한다.
 */
@Component
public class SeedData {

    private static final String INVEST_SEED = "db/migration/V10__invest_seed.sql";

    private final DataSource dataSource;

    public SeedData(DataSource dataSource) {
        this.dataSource = dataSource;
    }

    public void loadInvestSeed() {
        ResourceDatabasePopulator populator = new ResourceDatabasePopulator(new ClassPathResource(INVEST_SEED));
        populator.setSqlScriptEncoding("UTF-8");
        populator.execute(dataSource);
    }
}
