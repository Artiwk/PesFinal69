<script setup>
import { onMounted, ref } from 'vue';
import api, { errMsg } from '../api.js';

const users = ref([]);
const filter = ref('');
const error = ref('');
const okMsg = ref('');
const form = ref({ username: '', password: '123456', full_name: '', email: '', phone: '', department: '', position: '', role: 'evaluatee' });

async function load() {
  try {
    const { data } = await api.get('/users', { params: filter.value ? { role: filter.value } : {} });
    users.value = data.data;
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function create() {
  error.value = '';
  okMsg.value = '';
  try {
    await api.post('/users', form.value);
    okMsg.value = 'เพิ่มผู้ใช้งานสำเร็จ';
    form.value = { username: '', password: '123456', full_name: '', email: '', phone: '', department: '', position: '', role: 'evaluatee' };
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function resetPassword(u) {
  if (!confirm(`รีเซ็ตรหัสผ่านของ ${u.full_name}?`)) return;
  try {
    const { data } = await api.put(`/users/${u.id}/password`);
    okMsg.value = `รหัสผ่านใหม่ของ ${u.full_name}: ${data.data.password} (กรุณาจดไว้)`;
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function removeUser(u) {
  if (!confirm(`ลบผู้ใช้ ${u.full_name}?`)) return;
  try {
    await api.delete(`/users/${u.id}`);
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

onMounted(load);
</script>

<template>
  <h1>จัดการผู้ใช้งาน</h1>
  <div class="msg error" v-if="error">{{ error }}</div>
  <div class="msg success" v-if="okMsg">{{ okMsg }}</div>

  <div class="card">
    <h3>เพิ่มผู้ใช้งาน</h3>
    <form class="row" @submit.prevent="create">
      <div><label>ชื่อผู้ใช้</label><input v-model="form.username" required /></div>
      <div><label>รหัสผ่าน</label><input v-model="form.password" required /></div>
      <div><label>ชื่อ-นามสกุล</label><input v-model="form.full_name" required /></div>
      <div><label>บทบาท</label>
        <select v-model="form.role">
          <option value="evaluatee">ผู้รับการประเมิน</option>
          <option value="committee">กรรมการผู้ประเมิน</option>
          <option value="personnel">ฝ่ายบุคลากร</option>
        </select>
      </div>
      <div><label>อีเมล</label><input v-model="form.email" type="email" /></div>
      <div><label>แผนก</label><input v-model="form.department" /></div>
      <div><label>ตำแหน่ง</label><input v-model="form.position" /></div>
      <button type="submit">เพิ่ม</button>
    </form>
  </div>

  <div class="row">
    <div><label>กรองตามบทบาท</label>
      <select v-model="filter" @change="load">
        <option value="">ทั้งหมด</option>
        <option value="personnel">ฝ่ายบุคลากร</option>
        <option value="evaluatee">ผู้รับการประเมิน</option>
        <option value="committee">กรรมการ</option>
      </select>
    </div>
  </div>

  <table>
    <thead>
      <tr><th>#</th><th>ชื่อผู้ใช้</th><th>ชื่อ-นามสกุล</th><th>บทบาท</th><th>แผนก/ตำแหน่ง</th><th>อีเมล</th><th></th></tr>
    </thead>
    <tbody>
      <tr v-for="u in users" :key="u.id">
        <td>{{ u.id }}</td>
        <td>{{ u.username }}</td>
        <td>{{ u.full_name }}</td>
        <td>{{ { personnel: 'บุคลากร', evaluatee: 'ผู้รับการประเมิน', committee: 'กรรมการ' }[u.role] }}</td>
        <td>{{ u.department || '-' }} / {{ u.position || '-' }}</td>
        <td>{{ u.email || '-' }}</td>
        <td>
          <button class="small gray" @click="resetPassword(u)">รีเซ็ตรหัสผ่าน</button>
          <button class="small red" @click="removeUser(u)">ลบ</button>
        </td>
      </tr>
      <tr v-if="!users.length"><td colspan="7" class="muted">ยังไม่มีข้อมูล</td></tr>
    </tbody>
  </table>
</template>
