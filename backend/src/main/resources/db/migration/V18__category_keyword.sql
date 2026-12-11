-- 가맹점 이름으로 카테고리를 짐작하는 낱말표를 서버로 옮긴다. 고칠 때는 행을 고친다. 앱은 다음에 켜질 때 새 표를 받는다.

create table category_keyword_group
(
    id            bigint       not null auto_increment comment '낱말 묶음 고유 식별자',
    category_code varchar(30)  not null comment '기본 카테고리 코드 (cafe, food …)',
    labels        varchar(200) not null comment '서버 카테고리 이름과 맞출 때 쓰는 낱말. 쉼표로 나눈다',
    sort_order    integer      not null comment '정렬 순서. 같은 길이의 낱말이 겹치면 앞 묶음이 이긴다',
    create_time   datetime(6)  not null,
    update_time   datetime(6)  not null,
    primary key (id),
    constraint uk_category_keyword_group_code unique (category_code)
) engine = InnoDB;

create table category_keyword
(
    id            bigint      not null auto_increment comment '낱말 고유 식별자',
    category_code varchar(30) not null comment '묶음의 카테고리 코드 (category_keyword_group.category_code)',
    word          varchar(60) not null comment '가맹점 이름에 들어 있으면 이 카테고리로 보는 낱말',
    create_time   datetime(6) not null,
    update_time   datetime(6) not null,
    primary key (id),
    constraint uk_category_keyword_word unique (word)
) engine = InnoDB;
