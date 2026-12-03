<script setup>
import { onMounted, ref } from 'vue';
import api, { errMsg } from '../api.js';

const rows = ref([]);
const error = ref('');

const statusLabel = (s) => (s === 'submitted' ? 'ยืนยันแล้ว' : s === 'draft' ? 'ร่าง' : 'ยังไม่เริ่ม');

async function load() {
  try {
    const { data } = await api.get('/committee/assignments');
    rows.value = data.data;
  } catch (e) {
    error.value = errMsg(e);
  }
}

onMounted(load);
</script>

<template>
  <h1>รายการที่ต้องประเมิน</h1>
  <div class="msg error" v-if="error">{{ error }}</div>

  <table>
    <thead>
      <tr><th>ผู้รับการประเมิน</th><th>ช่วงเวลา</th><th>บทบาทของฉัน</th><th>สถานะ</th><th>ให้คะแนนแล้ว</th><th>คะแนน %</th><th></th></tr>
    </thead>
    <tbody>
      <tr v-for="r in rows" :key="r.id">
        <td>
          <strong>{{ r.evaluatee_name }}</strong>
          <div class="muted">{{ r.department }} {{ r.position }}</div>
        </td>
        <td>{{ r.period_name }}<div class="muted">{{ r.start_date }} - {{ r.end_date }}</div></td>
        <td>{{ r.committee_role === 'president' ? 'ประธานกรรมการ' : 'กรรมการ' }}</td>
        <td>
          <span class="badge" :class="r.status === 'submitted' ? 'ok' : r.status === 'draft' ? 'warn' : ''">
            {{ statusLabel(r.status) }}
          </span>
        </td>
        <td>{{ r.scored }}/{{ r.total_indicators }}</td>
        <td>{{ r.percent }}%</td>
        <td><RouterLink :to="`/committee/${r.id}`"><button class="small">ให้คะแนน</button></RouterLink></td>
      </tr>
      <tr v-if="!rows.length"><td colspan="7" class="muted">ยังไม่มีงานที่ต้องประเมิน</td></tr>
    </tbody>
  </table>
</template>
