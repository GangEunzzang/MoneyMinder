-- 주인을 이메일 문자열이 아니라 users.id 로 가리킨다. 이메일이 바뀌거나 재가입해도 데이터가 엉뚱한 사람에게 붙지 않는다.
-- users 에 짝이 없는 행은 주인을 알 수 없으므로 지운다. 기본 카테고리는 주인이 없어 0 을 쓴다.

alter table category
    add column user_id bigint comment '유저 식별자';

update category
set user_id = 0
where is_custom = false
   or user_email = 'DEFAULT_CATEGORY';

update category
set user_id = (select u.id from users u where u.email = category.user_email)
where user_id is null;

delete
from category
where user_id is null;

drop index idx_category_user_email on category;

alter table category
    drop column user_email;

alter table category
    modify column user_id bigint not null comment '유저 식별자';

create index idx_category_user_id on category (user_id);

alter table account_book
    add column user_id bigint comment '유저 식별자';

update account_book
set user_id = (select u.id from users u where u.email = account_book.user_email);

delete
from account_book
where user_id is null;

drop index idx_accountbook_user_email on account_book;

alter table account_book
    drop column user_email;

alter table account_book
    modify column user_id bigint not null comment '유저 식별자';

create index idx_accountbook_user_id on account_book (user_id);

alter table budget
    add column user_id bigint comment '유저 식별자';

update budget
set user_id = (select u.id from users u where u.email = budget.user_email);

delete
from budget
where user_id is null;

drop index idx_budget_user_email on budget;

alter table budget
    drop column user_email;

alter table budget
    modify column user_id bigint not null comment '유저 식별자';

create index idx_budget_user_id on budget (user_id);

alter table payment_method
    add column user_id bigint comment '유저 식별자';

update payment_method
set user_id = (select u.id from users u where u.email = payment_method.user_email);

delete
from payment_method
where user_id is null;

drop index idx_payment_method_user_email on payment_method;

alter table payment_method
    drop column user_email;

alter table payment_method
    modify column user_id bigint not null comment '유저 식별자';

create index idx_payment_method_user_id on payment_method (user_id);

alter table recurring
    add column user_id bigint comment '유저 식별자';

update recurring
set user_id = (select u.id from users u where u.email = recurring.user_email);

delete
from recurring
where user_id is null;

drop index idx_recurring_user_email on recurring;

alter table recurring
    drop column user_email;

alter table recurring
    modify column user_id bigint not null comment '유저 식별자';

create index idx_recurring_user_id on recurring (user_id);

alter table mission
    add column user_id bigint comment '유저 식별자';

update mission
set user_id = (select u.id from users u where u.email = mission.user_email);

delete
from mission
where user_id is null;

drop index idx_mission_user_email on mission;

alter table mission
    drop column user_email;

alter table mission
    modify column user_id bigint not null comment '유저 식별자';

create index idx_mission_user_id on mission (user_id);

alter table device_token
    add column user_id bigint comment '유저 식별자';

update device_token
set user_id = (select u.id from users u where u.email = device_token.user_email);

delete
from device_token
where user_id is null;

drop index idx_device_token_user_email on device_token;

alter table device_token
    drop column user_email;

alter table device_token
    modify column user_id bigint not null comment '유저 식별자';

create index idx_device_token_user_id on device_token (user_id);
