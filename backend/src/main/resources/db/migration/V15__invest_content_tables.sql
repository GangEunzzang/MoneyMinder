-- 투자 화면의 상품 묶음 · 용어 풀이 · 계산 기준값 · 안내 문구를 서버로 옮긴다.
-- 고칠 때는 행을 고친다. 앱은 다음에 켜질 때 새 값을 받는다.

alter table invest_product
    modify column product_group varchar(20) not null comment '묶음 코드 (invest_group.code)';

create table invest_group
(
    id          bigint       not null auto_increment comment '상품 묶음 고유 식별자',
    code        varchar(20)  not null comment '묶음 코드',
    label       varchar(40)  not null comment '묶음 이름',
    hint        varchar(100) not null comment '묶음 한 줄 설명',
    sort_order  integer      not null comment '정렬 순서',
    create_time datetime(6)  not null,
    update_time datetime(6)  not null,
    primary key (id),
    constraint uk_invest_group_code unique (code)
) engine = InnoDB;

create table invest_glossary_term
(
    id          bigint       not null auto_increment comment '용어 고유 식별자',
    group_name  varchar(40)  not null comment '용어 묶음 이름',
    group_order integer      not null comment '묶음 정렬 순서',
    term        varchar(60)  not null comment '용어',
    description varchar(500) not null comment '풀이',
    sort_order  integer      not null comment '묶음 안 정렬 순서',
    create_time datetime(6)  not null,
    update_time datetime(6)  not null,
    primary key (id),
    constraint uk_invest_glossary_term unique (term)
) engine = InnoDB;

create table invest_parameter
(
    id           bigint         not null auto_increment comment '계산 기준값 고유 식별자',
    param_key    varchar(80)    not null comment '기준값 이름',
    value_type   varchar(10)    not null comment '값 종류 (MONEY, RATE, NUMBER, TEXT)',
    number_value decimal(20, 6) null comment '숫자 값. 비율은 0.165 처럼 적는다',
    text_value   varchar(255)   null comment '글자 값',
    min_value    decimal(20, 6) null comment '허용 하한. 벗어나면 서버가 내려 주지 않는다',
    max_value    decimal(20, 6) null comment '허용 상한. 벗어나면 서버가 내려 주지 않는다',
    unit         varchar(10)    null comment '단위',
    label        varchar(60)    not null comment '무슨 값인지',
    as_of        date           not null comment '값을 확인한 날',
    source       varchar(255)   null comment '출처. 확인하지 못한 값은 비어 있다',
    sort_order   integer        not null comment '정렬 순서',
    create_time  datetime(6)    not null,
    update_time  datetime(6)    not null,
    primary key (id),
    constraint uk_invest_parameter_key unique (param_key)
) engine = InnoDB;

create table invest_text
(
    id          bigint       not null auto_increment comment '안내 문구 고유 식별자',
    text_key    varchar(80)  not null comment '문구 이름',
    content     varchar(500) not null comment '문구',
    create_time datetime(6)  not null,
    update_time datetime(6)  not null,
    primary key (id),
    constraint uk_invest_text_key unique (text_key)
) engine = InnoDB;
