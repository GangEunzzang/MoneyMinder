-- 로그인 없이 쓰는 계정을 지어낸 이메일의 일반 가입이 아니라 제 종류로 둔다.
-- 게스트는 이메일이 없고 provider_id 에 서버가 만든 게스트 식별자, password 에 비밀값 해시가 들어간다.

alter table users
    modify column social_type enum ('GOOGLE','KAKAO','NAVER','NORMAL','GUEST') comment '가입 종류';
