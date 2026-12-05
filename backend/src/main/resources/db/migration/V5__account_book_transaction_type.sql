-- 거래가 수입인지 지출인지를 거래 자신이 갖는다. 카테고리를 고치거나 지워도 지난 합계가 바뀌지 않는다.

alter table account_book
    add column transaction_type varchar(10) default '999' not null comment '거래 유형 (수입 또는 지출). 기록할 때의 카테고리 유형을 그대로 담는다';

update account_book
set transaction_type = coalesce(
        (select c.category_type from category c where c.category_code = account_book.category_code), '999');
