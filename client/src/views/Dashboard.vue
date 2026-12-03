<script setup>
import { onMounted, ref } from 'vue';
import api, { errMsg } from '../api.js';
import { useAuth } from '../store.js';

const auth = useAuth();
const loading = ref(true);
const error = ref('');
const summary = ref(null);
const myTasks = ref(null);
const progress = ref(null);

onMounted(async () => {
  try {
    if (auth.role === 'personnel') {
      const { data } = await api.get('/reports/summary');
      summary.value = data.data;
    } else if (auth.role === 'evaluatee') {
      const { data } = await api.get('/my/assessment');
      progress.value = data.data.progress;
      summary.value = { period: data.data.period, is_open: data.data.is_open };
    } else {
      const { data } = await api.get('/committee/assignments');
      myTasks.value = data.data;
    }
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    loading.value = false;
  }
});
</script>

<template>
  <h1>แดชบอร์ด</h1>
  <p class="muted">ยินดีต้อนรับ {{ auth.user?.full_name }}</p>
  <div class="msg error" v-if="error">{{ error }}</div>

  <div v-if="loading" class="muted">กำลังโหลด...</div>

  <template v-if="auth.role === 'personnel' && summary">
    <h2>{{ summary.period?.name }} ({{ summary.period?.start_date }} - {{ summary.period?.end_date }})</h2>
    <div class="grid">
      <div class="stat">ผู้รับการประเมิน<b>{{ summary.total_evaluatees }}</b></div>
      <div class="stat">กรรมการ<b>{{ summary.total_committees }}</b></div>
      <div class="stat">งานประเมินทั้งหมด<b>{{ summary.total_assignments }}</b></div>
      <div class="stat">ยืนยันผลแล้ว<b>{{ summary.submitted }}</b></div>
      <div class="stat">บันทึกร่าง<b>{{ summary.draft }}</b></div>
      <div class="stat">ยังไม่เริ่ม<b>{{ summary.not_started }}</b></div>
      <div class="stat">คะแนนเฉลี่ย (%)<b>{{ summary.avg_score }}</b></div>
      <div class="stat">ตัวชี้วัดทั้งหมด<b>{{ summary.total_indicators }}</b></div>
    </div>
    <div class="row" style="margin-top: 12px">
      <RouterLink to="/track"><button>ดูรายงานรายบุคคล</button></RouterLink>
      <RouterLink to="/topics"><button class="gray">จัดการหัวข้อ/ตัวชี้วัด</button></RouterLink>
    </div>
  </template>

  <template v-if="auth.role === 'evaluatee' && summary">
    <h2>{{ summary.period?.name }}</h2>
    <div class="stat" style="max-width: 380px">
      ความคืบหน้าการบันทึกข้อมูล {{ progress.percent }}%
      <div class="progress"><span :style="{ width: progress.percent + '%' }"></span></div>
      <div class="muted">{{ progress.done }} / {{ progress.total }} ตัวชี้วัด</div>
    </div>
    <p class="muted">สถานะช่วงเวลา: {{ summary.is_open ? 'เปิดให้ประเมิน' : 'ปิด/ยังไม่ถึงเวลา' }}</p>
    <RouterLink to="/my-assessment"><button>ไปที่การประเมินตนเอง</button></RouterLink>
  </template>

  <template v-if="auth.role === 'committee' && myTasks">
    <div class="grid">
      <div class="stat">งานที่ต้องประเมิน<b>{{ myTasks.length }}</b></div>
      <div class="stat">ยืนยันแล้ว<b>{{ myTasks.filter((t) => t.status === 'submitted').length }}</b></div>
      <div class="stat">ยังไม่ยืนยัน<b>{{ myTasks.filter((t) => t.status !== 'submitted').length }}</b></div>
    </div>
    <RouterLink to="/committee"><button style="margin-top: 12px">ไปที่รายการที่ต้องประเมิน</button></RouterLink>
  </template>
</template>
