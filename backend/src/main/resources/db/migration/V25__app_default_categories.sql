-- 서버 기본 카테고리를 앱 기본 카테고리 14개에 맞춘다. 앱은 그동안 기본 카테고리까지 사용자 카테고리로 올려
-- 공유 그룹 예산의 카테고리별 사용이 전부 「그 외」로 묶였다. 새 기본 카테고리(DC018~DC022) 행은 CategoryInitializer 가 만든다.
-- 사용자 카테고리 중 앱 기본 카테고리와 이름 · 유형이 같은 것은 기본 카테고리로 합친다. 기록 · 예산 · 고정지출은
-- 기본 코드를 가리키게 옮기고 합친 카테고리 행은 삭제 표시만 한다. 이름을 바꾼 것은 사용자 카테고리로 남는다.

update category set category_name = '수입', description = '수입' where category_code = 'DC001';
update category set category_name = '교통', description = '교통' where category_code = 'DC007';
update category set category_name = '통신', description = '통신' where category_code = 'DC009';
update category set category_name = '생활', description = '생활' where category_code = 'DC010';
update category set category_name = '문화', description = '문화' where category_code = 'DC012';
update category set category_name = '미용', description = '미용' where category_code = 'DC013';
update category set category_name = '의료', description = '의료' where category_code = 'DC014';
update category set category_name = '기타', description = '기타' where category_code = 'DC017';

create table category_app_default
(
    category_code varchar(30)  not null,
    category_name varchar(255) not null,
    category_type varchar(255) not null,
    primary key (category_code)
);

insert into category_app_default (category_code, category_name, category_type)
values ('DC001', '수입', '001'),
       ('DC006', '식비', '002'),
       ('DC007', '교통', '002'),
       ('DC009', '통신', '002'),
       ('DC010', '생활', '002'),
       ('DC012', '문화', '002'),
       ('DC013', '미용', '002'),
       ('DC014', '의료', '002'),
       ('DC017', '기타', '002'),
       ('DC018', '카페·간식', '002'),
       ('DC019', '쇼핑', '002'),
       ('DC020', '교육', '002'),
       ('DC021', '여행', '002'),
       ('DC022', '구독', '002');

create table category_merge
(
    from_code varchar(30) not null,
    to_code   varchar(30) not null,
    primary key (from_code)
);

insert into category_merge (from_code, to_code)
select c.category_code, d.category_code
from category c
         join category_app_default d
              on trim(c.category_name) = d.category_name and c.category_type = d.category_type
where c.is_custom = true
  and coalesce(c.is_deleted, false) = false;

update account_book
set category_code = (select m.to_code from category_merge m where m.from_code = account_book.category_code)
where category_code in (select from_code from category_merge);

update recurring
set category_code = (select m.to_code from category_merge m where m.from_code = recurring.category_code)
where category_code in (select from_code from category_merge);

-- 같은 달 같은 카테고리 예산은 하나뿐이다(V11). 합치며 겹치면 가장 나중에 만든 것만 남긴다.
delete
from budget
where id not in (select keep_id
                 from (select max(b.id) as keep_id
                       from budget b
                                left join category_merge m on m.from_code = b.category_code
                       group by b.user_id, b.budget_year, b.budget_month,
                                coalesce(m.to_code, b.category_code, '')) kept);

update budget
set category_code = (select m.to_code from category_merge m where m.from_code = budget.category_code)
where category_code in (select from_code from category_merge);

update category
set is_deleted = true
where category_code in (select from_code from category_merge);

drop table category_merge;

drop table category_app_default;
