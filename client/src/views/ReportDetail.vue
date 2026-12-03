<script setup>
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import api, { errMsg } from '../api.js';
import { useAuth } from '../store.js';

const route = useRoute();
const auth = useAuth();
const data = ref(null);
const error = ref('');

async function load() {
  try {
    const res = await api.get(`/reports/evaluatees/${route.params.id}`);
    data.value = res.data.data;
  } catch (e) {
    error.value = errMsg(e);
  }
}

function downloadPdf() {
  // ต้องแนบ token จึงดาวน์โหลดผ่าน fetch แล้วสร้าง blob
  api.get(`/reports/evaluatees/${route.params.id}/pdf`, { responseType: 'blob' })
    .then((res) => {
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `evaluation-${route.params.id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    })
    .catch((e) => (error.value = errMsg(e)));
}

onMounted(load);
</script>

<template>
  <h1>รายงานผลการประเมินรายบุคคล</h1>
  <div class="msg error" v-if="error">{{ error }}</div>

  <template v-if="data">
    <div class="card">
      <strong>{{ data.user.full_name }}</strong>
      <div class="muted">{{ data.user.position }} | {{ data.user.department }} | {{ data.user.email }}</div>
      <div class="muted">ช่วงเวลา: {{ data.period.name }} ({{ data.period.start_date }} - {{ data.period.end_date }})</div>
      <button style="margin-top: 8px" @click="downloadPdf">Export PDF</button>
    </div>

    <div class="card" v-for="t in data.topics" :key="t.id">
      <h3>{{ t.name }}</h3>
      <table>
        <thead>
          <tr><th>ตัวชี้วัด</th><th>น้ำหนัก</th><th>ประเมินตนเอง</th><th>หลักฐาน</th><th>กรรมการ</th></tr>
        </thead>
        <tbody>
          <tr v-for="i in t.indicators" :key="i.id">
            <td>{{ i.name }}<div class="muted">{{ i.detail }}</div></td>
            <td>{{ i.weight }}</td>
            <td>{{ i.self_score ?? '-' }}</td>
            <td>
              <ul class="items" v-if="i.items.length">
                <li v-for="it in i.items" :key="it.id">
                  {{ it.detail }}
                  <a v-if="it.evidence_url" :href="it.evidence_url" target="_blank">[URL]</a>
                  <a v-if="it.file_path" :href="it.file_path" target="_blank">[ไฟล์]</a>
                </li>
              </ul>
              <span v-else class="muted">-</span>
            </td>
            <td>
              <div v-for="c in data.committees" :key="c.id">
                {{ c.committee_name }}:
                {{ (c.scores.find((s) => s.indicator_id === i.id) || {}).score ?? '-' }}
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="card">
      <h3>สรุปของกรรมการ</h3>
      <table>
        <thead><tr><th>กรรมการ</th><th>บทบาท</th><th>สถานะ</th><th>คะแนน %</th><th>ความคิดเห็นสรุป</th><th>ลายเซ็น</th></tr></thead>
        <tbody>
          <tr v-for="c in data.committees" :key="c.id">
            <td>{{ c.committee_name }}</td>
            <td>{{ c.committee_role === 'president' ? 'ประธาน' : 'กรรมการ' }}</td>
            <td><span class="badge" :class="c.status === 'submitted' ? 'ok' : 'warn'">{{ c.status === 'submitted' ? 'ยืนยันแล้ว' : 'ร่าง' }}</span></td>
            <td>{{ c.percent }}%</td>
            <td>{{ c.summary_comment || '-' }}</td>
            <td><img v-if="c.signature_path" :src="c.signature_path" alt="ลายเซ็น" style="max-height: 40px" /></td>
          </tr>
          <tr v-if="!data.committees.length"><td colspan="6" class="muted">ยังไม่มีการมอบหมายกรรมการ</td></tr>
        </tbody>
      </table>
    </div>
  </template>
</template>
