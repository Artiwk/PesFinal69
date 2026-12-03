<script setup>
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import api, { errMsg } from '../api.js';
import { useAuth } from '../store.js';

const router = useRouter();
const auth = useAuth();
const mode = ref('login');
const busy = ref(false);
const error = ref('');
const message = ref('');

const loginForm = ref({ username: '', password: '' });
const regForm = ref({ username: '', password: '', full_name: '', email: '', phone: '', department: '', position: '' });

async function login() {
  error.value = '';
  busy.value = true;
  try {
    const { data } = await api.post('/auth/login', loginForm.value);
    auth.setAuth(data.data.token, data.data.user);
    router.push('/');
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}

async function register() {
  error.value = '';
  message.value = '';
  busy.value = true;
  try {
    await api.post('/auth/register', regForm.value);
    message.value = 'ลงทะเบียนสำเร็จ กรุณาเข้าสู่ระบบ';
    mode.value = 'login';
    loginForm.value.username = regForm.value.username;
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="login card">
    <h1>ระบบประเมินบุคลากร</h1>
    <div class="msg error" v-if="error">{{ error }}</div>
    <div class="msg success" v-if="message">{{ message }}</div>

    <form v-if="mode === 'login'" @submit.prevent="login">
      <label>ชื่อผู้ใช้</label>
      <input v-model="loginForm.username" required />
      <label>รหัสผ่าน</label>
      <input v-model="loginForm.password" type="password" required />
      <button :disabled="busy" type="submit">{{ busy ? 'กำลังเข้าสู่ระบบ...' : 'เข้าสู่ระบบ' }}</button>
      <p class="muted">
        ยังไม่มีบัญชี?
        <a href="#" @click.prevent="mode = 'register'">ลงทะเบียนผู้รับการประเมิน</a>
      </p>
    </form>

    <form v-else @submit.prevent="register">
      <label>ชื่อผู้ใช้</label>
      <input v-model="regForm.username" required />
      <label>รหัสผ่าน (6 ตัวอักษรขึ้นไป)</label>
      <input v-model="regForm.password" type="password" required />
      <label>ชื่อ-นามสกุล</label>
      <input v-model="regForm.full_name" required />
      <label>อีเมล</label>
      <input v-model="regForm.email" type="email" />
      <label>โทรศัพท์</label>
      <input v-model="regForm.phone" />
      <label>แผนก/หน่วยงาน</label>
      <input v-model="regForm.department" />
      <label>ตำแหน่ง</label>
      <input v-model="regForm.position" />
      <button :disabled="busy" type="submit">ลงทะเบียน</button>
      <p class="muted"><a href="#" @click.prevent="mode = 'login'">กลับไปหน้าเข้าสู่ระบบ</a></p>
    </form>

    <p class="muted">บัญชีตัวอย่าง: hr1 / emp1 / com1 รหัสผ่าน 123456</p>
  </div>
</template>
