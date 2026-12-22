-- 앱은 글자 수를 막지 않는다. 넘치면 기록이 영영 올라오지 못해 로그아웃까지 막히므로 칸을 넓힌다.

alter table account_book
    modify column memo varchar(1000) comment '메모';

alter table account_book
    modify column merchant varchar(1000) comment '상호';

alter table payment_method
    modify column name varchar(255) not null comment '결제수단 이름';

alter table recurring
    modify column name varchar(255) not null comment '고정지출 이름';
