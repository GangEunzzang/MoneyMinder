-- 고정지출을 앱을 켜지 않은 달까지 채운다. 이미 있던 고정지출은 지난 한 달까지만 거슬러 간다.

alter table recurring
    add column record_from varchar(7) null comment '자동기록을 시작한 달 (yyyy-MM). 이보다 앞선 달은 만들지 않는다';

update recurring
set record_from = greatest(substring(cast(timestampadd(month, -1, current_date) as char(30)), 1, 7),
                           substring(cast(create_time as char(30)), 1, 7));

-- 이미 자동기록된 거래에도 회차 열쇠(r1.고정지출 번호.달)를 붙인다. 이름이 겹치는 고정지출은 어느 것인지 알 수 없어 두고 간다.
update account_book
set capture_key = (select concat('r1.', fixed.id, '.', substring(cast(account_book.transaction_date as char(10)), 1, 7))
                   from recurring fixed
                   where fixed.user_id = account_book.user_id
                     and fixed.name = account_book.merchant
                     and fixed.is_deleted = false)
where source = 'RECURRING'
  and capture_key is null
  and is_deleted = false
  and (select count(*)
       from recurring same_name
       where same_name.user_id = account_book.user_id
         and same_name.name = account_book.merchant
         and same_name.is_deleted = false) = 1
  and id in (select first_id
             from (select min(book.id) as first_id
                   from account_book book
                   where book.source = 'RECURRING'
                     and book.capture_key is null
                     and book.is_deleted = false
                   group by book.user_id, book.merchant, substring(cast(book.transaction_date as char(10)), 1, 7)) firsts);
