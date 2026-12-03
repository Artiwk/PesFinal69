<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import api, { errMsg } from '../api.js';
import { useAuth } from '../store.js';

const auth = useAuth();
const router = useRouter();
const form = ref({ old_password: '', new_password: '' });
const error = ref('');
const okMsg = ref('');

async function submit() {
  error.value = '';
  try {
    await api.post('/auth/change-password', form.value);
    okMsg.value = 'เปลี่ยนรหัสผ่านสำเร็จ';
    await auth.refresh();
    setTimeout(() => router.push('/'), 600);
  } catch (e) {
    error.value = errMsg(e);
  }
}
</script>

<template>
  <div class="card" style="max-width: 420px">
    <h1>เปลี่ยนรหัสผ่าน</h1>
    <p class="muted" v-if="auth.user?.must_change_password">กรุณาเปลี่ยนรหัสผ่านก่อนใช้งานครั้งแรก</p>
    <div class="msg error" v-if="error">{{ error }}</div>
    <div class="msg success" v-if="okMsg">{{ okMsg }}</div>
    <form @submit.prevent="submit">
      <label>รหัสผ่านเดิม</label>
      <input v-model="form.old_password" type="password" required style="width: 100%; margin-bottom: 8px" />
      <label>รหัสผ่านใหม่ (6 ตัวอักษรขึ้นไป)</label>
      <input v-model="form.new_password" type="password" required style="width: 100%; margin-bottom: 8px" />
      <button type="submit">บันทึก</button>
    </form>
  </div>
</template>
