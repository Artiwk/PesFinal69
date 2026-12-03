<script setup>
import { ref } from 'vue';
import api, { errMsg } from '../api.js';

const fileInput = ref(null);
const error = ref('');
const okMsg = ref('');

async function backup() {
  error.value = '';
  okMsg.value = '';
  try {
    const { data } = await api.get('/backup');
    const blob = new Blob([JSON.stringify(data.data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    okMsg.value = 'สำรองข้อมูลสำเร็จ';
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function restore() {
  error.value = '';
  okMsg.value = '';
  const file = fileInput.value?.files?.[0];
  if (!file) {
    error.value = 'กรุณาเลือกไฟล์สำรอง (.json)';
    return;
  }
  if (!confirm('กู้คืนข้อมูลจะลบข้อมูลปัจจุบันทั้งหมดและแทนที่ด้วยไฟล์สำรอง ยืนยันหรือไม่?')) return;
  try {
    const text = await file.text();
    const json = JSON.parse(text);
    await api.post('/backup/restore', { tables: json.tables || json });
    okMsg.value = 'กู้คืนข้อมูลสำเร็จ';
  } catch (e) {
    error.value = errMsg(e);
  }
}
</script>

<template>
  <h1>สำรองและกู้คืนข้อมูล</h1>
  <div class="msg error" v-if="error">{{ error }}</div>
  <div class="msg success" v-if="okMsg">{{ okMsg }}</div>

  <div class="card">
    <h3>สำรองข้อมูล (Backup)</h3>
    <p class="muted">ดาวน์โหลดข้อมูลทุกตารางเป็นไฟล์ JSON</p>
    <button @click="backup">ดาวน์โหลดไฟล์สำรอง</button>
  </div>

  <div class="card">
    <h3>กู้คืนข้อมูล (Restore)</h3>
    <p class="muted">เลือกไฟล์ JSON ที่สำรองไว้ ระบบจะแทนที่ข้อมูลปัจจุบันทั้งหมด</p>
    <input type="file" accept="application/json" ref="fileInput" />
    <button class="red" style="margin-left: 8px" @click="restore">กู้คืนข้อมูล</button>
  </div>
</template>
