-- 투자 탭. 사용자의 프로필 · 저축 계획과, 앱에 박혀 있던 상품 설명 · 정책 조건 · 기준 금리를 서버로 옮긴다.

create table invest_profile
(
    id            bigint      not null auto_increment comment '투자 프로필 고유 식별자',
    user_id       bigint      not null comment '유저 식별자',
    birth_year    integer     not null comment '태어난 해',
    annual_salary bigint      not null comment '연 소득 (원)',
    work_type     varchar(10) not null comment '일하는 형태 (EMPLOYEE, SME, SELF, NONE)',
    homeless      bit         not null comment '무주택 여부',
    create_time   datetime(6) not null,
    update_time   datetime(6) not null,
    primary key (id),
    constraint uk_invest_profile_user_id unique (user_id)
) engine = InnoDB;

create table savings_plan
(
    id               bigint      not null auto_increment comment '저축 계획 고유 식별자',
    user_id          bigint      not null comment '유저 식별자',
    emergency_months integer     not null comment '비상금 목표 (생활비 몇 달치)',
    emergency_saved  bigint      not null comment '모아 둔 비상금 (원)',
    portfolio_type   varchar(10) not null comment '배분 성향 (STABLE, BALANCED, GROWTH)',
    pension_paid     bigint      not null comment '그 해 연금 계좌에 넣은 돈 (원)',
    pension_year     integer     not null comment '연금 납입액이 속한 해',
    create_time      datetime(6) not null,
    update_time      datetime(6) not null,
    primary key (id),
    constraint uk_savings_plan_user_id unique (user_id)
) engine = InnoDB;

create table savings_allocation
(
    id           bigint      not null auto_increment comment '저축 배분 고유 식별자',
    plan_id      bigint      not null comment '저축 계획 식별자',
    product_code varchar(40) not null comment '상품 코드',
    label        varchar(40) not null comment '화면에 보일 이름',
    amount       bigint      not null comment '매달 넣는 돈 (원)',
    sort_order   integer     not null comment '사용자가 정한 순서',
    create_time  datetime(6) not null,
    update_time  datetime(6) not null,
    primary key (id),
    constraint uk_savings_allocation_plan_product unique (plan_id, product_code)
) engine = InnoDB;

create table invest_product
(
    id            bigint       not null auto_increment comment '투자 상품 고유 식별자',
    code          varchar(40)  not null comment '상품 코드',
    product_group varchar(10)  not null comment '묶음 (SAFE, POLICY, TAX, MARKET)',
    name          varchar(40)  not null comment '상품 이름',
    icon          varchar(30)  not null comment '아이콘 이름',
    summary       varchar(255) not null comment '한 줄 설명',
    risk_grade    varchar(10)  not null comment '위험등급 (1~6, NONE, VARIES, UNGRADED)',
    lock_text     varchar(60)  not null comment '묶이는 기간 안내',
    detail_type   varchar(10)  not null comment '상세 화면 종류 (GENERIC, POLICY)',
    source        varchar(255) not null comment '출처',
    as_of         date         not null comment '내용을 확인한 날',
    calc_type     varchar(12)  not null comment '계산기 종류 (NONE, ACCUMULATE, REFUND)',
    range_low     decimal(6, 4) comment '가정 수익률 하한 (연)',
    range_high    decimal(6, 4) comment '가정 수익률 상한 (연)',
    sort_order    integer      not null comment '목록 정렬 순서',
    create_time   datetime(6)  not null,
    update_time   datetime(6)  not null,
    primary key (id),
    constraint uk_invest_product_code unique (code)
) engine = InnoDB;

create table invest_product_fact
(
    id           bigint       not null auto_increment comment '상품 사실 고유 식별자',
    product_code varchar(40)  not null comment '상품 코드',
    label        varchar(40)  not null comment '항목 이름',
    fact_value   varchar(100) not null comment '항목 값',
    sort_order   integer      not null comment '정렬 순서',
    create_time  datetime(6)  not null,
    update_time  datetime(6)  not null,
    primary key (id)
) engine = InnoDB;

create index idx_invest_product_fact_code on invest_product_fact (product_code);

create table invest_product_note
(
    id           bigint       not null auto_increment comment '상품 안내 고유 식별자',
    product_code varchar(40)  not null comment '상품 코드',
    kind         varchar(10)  not null comment '안내 종류 (GOOD, CAUTION)',
    content      varchar(255) not null comment '안내 문구',
    sort_order   integer      not null comment '정렬 순서',
    create_time  datetime(6)  not null,
    update_time  datetime(6)  not null,
    primary key (id)
) engine = InnoDB;

create index idx_invest_product_note_code on invest_product_note (product_code);

create table invest_product_faq
(
    id           bigint       not null auto_increment comment '상품 질문 고유 식별자',
    product_code varchar(40)  not null comment '상품 코드',
    question     varchar(100) not null comment '질문',
    answer       varchar(500) not null comment '답',
    sort_order   integer      not null comment '정렬 순서',
    create_time  datetime(6)  not null,
    update_time  datetime(6)  not null,
    primary key (id)
) engine = InnoDB;

create index idx_invest_product_faq_code on invest_product_faq (product_code);

create table policy_product
(
    id                   bigint        not null auto_increment comment '정책 상품 고유 식별자',
    code                 varchar(40)   not null comment '상품 코드',
    name                 varchar(40)   not null comment '상품 이름',
    monthly_limit        bigint        not null comment '월 납입 한도 (원)',
    months               integer       not null comment '가입 기간 (개월)',
    age_min              integer       not null comment '가입 나이 하한',
    age_max              integer       not null comment '가입 나이 상한',
    income_max           bigint        not null comment '가입할 수 있는 연 소득 상한 (원)',
    general_income_max   bigint        not null comment '일반형 기여금을 받는 연 소득 상한 (원)',
    preferred_income_max bigint        not null comment '우대형 기여금을 받는 연 소득 상한 (원)',
    general_rate         decimal(5, 4) not null comment '일반형 기여금 비율',
    preferred_rate       decimal(5, 4) not null comment '우대형 기여금 비율',
    recruiting           bit           not null comment '지금 모집 중인지',
    round_note           varchar(100) comment '모집 회차 안내',
    as_of                date          not null comment '내용을 확인한 날',
    source               varchar(255)  not null comment '출처',
    create_time          datetime(6)   not null,
    update_time          datetime(6)   not null,
    primary key (id),
    constraint uk_policy_product_code unique (code)
) engine = InnoDB;

create table reference_rate
(
    id          bigint        not null auto_increment comment '기준 금리 고유 식별자',
    code        varchar(30)   not null comment '금리 코드',
    label       varchar(40)   not null comment '금리 이름',
    rate_value  decimal(7, 4) not null comment '금리 (연 %)',
    as_of       date          not null comment '금리 기준일',
    sort_order  integer       not null comment '정렬 순서',
    create_time datetime(6)   not null,
    update_time datetime(6)   not null,
    primary key (id),
    constraint uk_reference_rate_code unique (code)
) engine = InnoDB;
