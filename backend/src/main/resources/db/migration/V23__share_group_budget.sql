-- 공유 그룹의 한 달 총예산. 카테고리 예산은 없다. 지우면 행을 지운다.
-- 그룹이 사라져도 행은 남긴다. 멤버가 없는 그룹이라 아무도 읽을 수 없다.

create table share_group_budget
(
    id           bigint         not null auto_increment comment '그룹 예산 고유 식별자',
    group_id     bigint         not null comment '공유 그룹 식별자',
    budget_year  integer        not null comment '예산 연도',
    budget_month integer        not null comment '예산 월',
    amount       decimal(38, 0) not null comment '그 달 총예산 (원)',
    create_time  datetime(6)    not null,
    update_time  datetime(6)    not null,
    primary key (id),
    constraint uk_share_group_budget_group_month unique (group_id, budget_year, budget_month)
) engine = InnoDB;
