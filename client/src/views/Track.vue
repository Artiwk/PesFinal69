<script setup>
import { onMounted, ref } from 'vue';
import api, { errMsg } from '../api.js';

const periods = ref([]);
const periodId = ref(null);
const rows = ref([]);
const error = ref('');
const okMsg = ref('');

async function load() {
  error.value = '';
  try {
    const p = await api.get('/periods');
    periods.value = p.data.data;
    if (!periodId.value && periods.value.length) periodId.value = periods.value[0].id;
    const { data } = await api.get('/reports/results', { params: { periodId: periodId.value } });
    rows.value = data.data.rows;
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function backup() {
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

onMounted(load);
</script>

<template>
  <h1>ติดตามผลการประเมิน</h1>
  <div class="msg error" v-if="error">{{ error }}</div>
  <div class="msg success" v-if="okMsg">{{ okMsg }}</div>

  <div class="row">
    <div><label>ช่วงเวลาการประเมิน</label>
      <select v-model="periodId" @change="load">
        <option v-for="p in periods" :key="p.id" :value="p.id">{{ p.name }}</option>
      </select>
    </div>
    <button class="gray" @click="backup">ดาวน์โหลดข้อมูลสำรอง (JSON)</button>
  </div>

  <table>
    <thead>
      <tr><th>ผู้รับการประเมิน</th><th>ความคืบหน้าข้อมูล</th><th>กรรมการ (สถานะ/คะแนน %)</th><th>คะแนนรวม %</th><th></th></tr>
    </thead>
    <tbody>
      <tr v-for="r in rows" :key="r.id">
        <td>
          <strong>{{ r.full_name }}</strong>
          <div class="muted">{{ r.department }} {{ r.position }}</div>
        </td>
        <td>
          {{ r.completion_percent }}%
          <div class="progress"><span :style="{ width: r.completion_percent + '%' }"></span></div>
        </td>
        <td>
          <div v-for="c in r.committees" :key="c.id">
            {{ c.committee_name }} ({{ c.committee_role === 'president' ? 'ประธาน' : 'กรรมการ' }}) -
            <span class="badge" :class="c.status === 'submitted' ? 'ok' : c.status === 'draft' ? 'warn' : ''">
              {{ c.status === 'submitted' ? 'ยืนยันแล้ว' : c.status === 'draft' ? 'ร่าง' : 'ยังไม่เริ่ม' }}
            </span>
            {{ c.percent }}% ({{ c.scored }}/{{ c.total_indicators }})
          </div>
          <span v-if="!r.committees.length" class="muted">ยังไม่มีกรรมการ</span>
        </td>
        <td>{{ r.final_percent }}%</td>
        <td><RouterLink :to="`/report/${r.id}`"><button class="small">รายงาน</button></RouterLink></td>
      </tr>
      <tr v-if="!rows.length"><td colspan="5" class="muted">ยังไม่มีข้อมูล</td></tr>
    </tbody>
  </table>
</template>
