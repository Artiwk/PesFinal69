<script setup>
import { onMounted, ref } from 'vue';
import api, { errMsg } from '../api.js';

const periods = ref([]);
const form = ref({ id: null, name: '', start_date: '', end_date: '', is_open: 1 });
const error = ref('');
const okMsg = ref('');

async function load() {
  try {
    const { data } = await api.get('/periods');
    periods.value = data.data;
  } catch (e) {
    error.value = errMsg(e);
  }
}

function edit(p) {
  form.value = { ...p, is_open: p.is_open ? 1 : 0 };
}

function reset() {
  form.value = { id: null, name: '', start_date: '', end_date: '', is_open: 1 };
}

async function save() {
  error.value = '';
  okMsg.value = '';
  try {
    if (form.value.id) await api.put(`/periods/${form.value.id}`, form.value);
    else await api.post('/periods', form.value);
    okMsg.value = 'บันทึกสำเร็จ';
    reset();
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function remove(p) {
  if (!confirm(`ลบช่วงเวลา "${p.name}" และข้อมูลที่เกี่ยวข้องทั้งหมด?`)) return;
  try {
    await api.delete(`/periods/${p.id}`);
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

onMounted(load);
</script>

<template>
  <h1>ช่วงเวลาการประเมิน</h1>
  <div class="msg error" v-if="error">{{ error }}</div>
  <div class="msg success" v-if="okMsg">{{ okMsg }}</div>

  <div class="card">
    <h3>{{ form.id ? 'แก้ไขช่วงเวลา' : 'เพิ่มช่วงเวลา' }}</h3>
    <form class="row" @submit.prevent="save">
      <div><label>ชื่อช่วงเวลา</label><input v-model="form.name" required /></div>
      <div><label>วันเริ่ม</label><input v-model="form.start_date" type="date" required /></div>
      <div><label>วันสิ้นสุด</label><input v-model="form.end_date" type="date" required /></div>
      <div><label>เปิดใช้งาน</label>
        <select v-model.number="form.is_open"><option :value="1">เปิด</option><option :value="0">ปิด</option></select>
      </div>
      <button type="submit">{{ form.id ? 'บันทึก' : 'เพิ่ม' }}</button>
      <button type="button" class="gray" v-if="form.id" @click="reset">ยกเลิก</button>
    </form>
  </div>

  <table>
    <thead>
      <tr><th>#</th><th>ชื่อช่วงเวลา</th><th>เริ่ม</th><th>สิ้นสุด</th><th>สถานะ</th><th></th></tr>
    </thead>
    <tbody>
      <tr v-for="p in periods" :key="p.id">
        <td>{{ p.id }}</td>
        <td>{{ p.name }}</td>
        <td>{{ p.start_date }}</td>
        <td>{{ p.end_date }}</td>
        <td><span class="badge" :class="p.is_open ? 'ok' : 'warn'">{{ p.is_open ? 'เปิด' : 'ปิด' }}</span></td>
        <td>
          <button class="small gray" @click="edit(p)">แก้ไข</button>
          <button class="small red" @click="remove(p)">ลบ</button>
          <RouterLink to="/topics"><button class="small">จัดการตัวชี้วัด</button></RouterLink>
        </td>
      </tr>
      <tr v-if="!periods.length"><td colspan="6" class="muted">ยังไม่มีข้อมูล</td></tr>
    </tbody>
  </table>
</template>
