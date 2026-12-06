-- 같은 달·같은 대상의 예산, 같은 미션은 한 사람에게 하나뿐이어야 한다. 서비스의 조회 후 저장만으로는 동시 요청을 막지 못한다.
-- 이미 겹친 행은 가장 나중에 만든 것(id 가 가장 큰 것)만 남긴다.

delete
from budget
where id not in (select keep_id
                 from (select max(id) as keep_id
                       from budget
                       group by user_id, budget_year, budget_month, coalesce(category_code, '')) kept);

-- 유니크 인덱스는 NULL 끼리를 다른 값으로 본다. 총액 예산(category_code 가 NULL)도 한 달에 하나만 두도록 NULL 을 빈 문자열로 접은 열에 건다.
alter table budget
    add column category_key varchar(255) generated always as (coalesce(category_code, ''));

alter table budget
    add constraint uk_budget_user_month_category unique (user_id, budget_year, budget_month, category_key);

delete
from mission
where id not in (select keep_id
                 from (select max(id) as keep_id
                       from mission
                       group by user_id, mission_code) kept);

alter table mission
    add constraint uk_mission_user_code unique (user_id, mission_code);
