<template>
  <div>
    <h1>로그인 완료</h1>
    <p>로그인이 완료되었습니다. 메인 페이지로 이동합니다...</p>
  </div>
</template>

<script>
import { mapActions } from 'vuex';
import api from '@/api/api';

export default {
  name: 'LoginCallback',
  async beforeRouteEnter(to, from, next) {
    next(vm => vm.handleLogin());
  },
  methods: {
    ...mapActions(['saveTokens', 'logout']),
    async handleLogin() {
      const code = new URLSearchParams(window.location.search).get('code');

      try {
        if (!code) throw new Error('no login code');
        const response = await api.post('/api/v1/auth/exchange', { code });
        const { accessToken, refreshToken } = response.data.data;
        await this.saveTokens({ accessToken, refreshToken });
        this.$router.push('/account');
      } catch (e) {
        this.logout();
        this.$router.push('/login');
      }
    },
  },
};
</script>

<style scoped>
/* 필요한 경우 스타일 추가 */
</style>
