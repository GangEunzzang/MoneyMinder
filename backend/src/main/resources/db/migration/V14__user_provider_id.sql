-- 소셜 가입자를 이메일이 아니라 제공자가 준 계정 식별자로 알아본다. 제공자 쪽 이메일이 바뀌거나 가려져도 같은 사람이다.
-- 지금까지는 식별자를 받아 두지 않았으므로 기존 소셜 행은 비워 두고, 다음 로그인 때 같은 제공자 · 같은 이메일이면 채운다.

alter table users
    add column provider_id varchar(255) null comment '소셜 제공자가 준 계정 식별자. 일반 가입은 null';

alter table users
    add constraint uk_users_social_account unique (social_type, provider_id);
