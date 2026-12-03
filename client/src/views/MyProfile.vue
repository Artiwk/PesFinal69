<script setup>
import { onMounted, ref } from 'vue';
import api, { errMsg } from '../api.js';
import { useAuth } from '../store.js';

const auth = useAuth();
const form = ref({ full_name: '', email: '', phone: '', department: '', position: '' });
const error = ref('');
const okMsg = ref('');

onMounted(async () => {
  try {
    const { data } = await api.get('/auth/me');
    form.value = { ...data.data };
  } catch (e) {
    error.value = errMsg(e);
  }
});

async function save() {
  error.value = '';
  okMsg.value = '';
  try {
    await api.put('/users/me', form.value);
    await auth.refresh();
    okMsg.value = 'บันทึกข้อมูลสำเร็จ';
  } catch (e) {
    error.value = errMsg(e);
  }
}
</script>

<template>
  <h1>ข้อมูลส่วนตัว</h1>
  <div class="msg error" v-if="error">{{ error }}</div>
  <div class="msg success" v-if="okMsg">{{ okMsg }}</div>
  <form class="card" @submit.prevent="save" style="max-width: 520px">
    <label>ชื่อผู้ใช้</label>
    <input :value="form.username" disabled style="width: 100%; margin-bottom: 8px" />
    <label>ชื่อ-นามสกุล</label>
    <input v-model="form.full_name" required style="width: 100%; margin-bottom: 8px" />
    <label>อีเมล</label>
    <input v-model="form.email" type="email" style="width: 100%; margin-bottom: 8px" />
    <label>โทรศัพท์</label>
    <input v-model="form.phone" style="width: 100%; margin-bottom: 8px" />
    <label>แผนก/หน่วยงาน</label>
    <input v-model="form.department" style="width: 100%; margin-bottom: 8px" />
    <label>ตำแหน่ง</label>
    <input v-model="form.position" style="width: 100%; margin-bottom: 8px" />
    <button type="submit">บันทึก</button>
    <RouterLink to="/change-password" style="margin-left: 10px">เปลี่ยนรหัสผ่าน</RouterLink>
  </form>
</template>
