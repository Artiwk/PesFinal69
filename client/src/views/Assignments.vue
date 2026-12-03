<script setup>
import { onMounted, ref } from 'vue';
import api, { errMsg } from '../api.js';

const periods = ref([]);
const evaluatees = ref([]);
const committees = ref([]);
const assignments = ref([]);
const periodId = ref(null);
const form = ref({ evaluatee_id: '', committee_id: '', committee_role: 'member' });
const error = ref('');
const okMsg = ref('');

async function load() {
  try {
    const [p, e, c] = await Promise.all([
      api.get('/periods'),
      api.get('/users', { params: { role: 'evaluatee' } }),
      api.get('/users', { params: { role: 'committee' } }),
    ]);
    periods.value = p.data.data;
    evaluatees.value = e.data.data;
    committees.value = c.data.data;
    if (!periodId.value && periods.value.length) periodId.value = periods.value[0].id;
    if (periodId.value) {
      const a = await api.get('/assignments', { params: { periodId: periodId.value } });
      assignments.value = a.data.data;
    }
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function create() {
  error.value = '';
  okMsg.value = '';
  if (!form.value.evaluatee_id || !form.value.committee_id) {
    error.value = 'กรุณาเลือกผู้รับการประเมินและกรรมการ';
    return;
  }
  try {
    await api.post('/assignments', { ...form.value, period_id: periodId.value });
    okMsg.value = 'มอบหมายกรรมการสำเร็จ';
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function remove(a) {
  if (!confirm('ลบการมอบหมายนี้?')) return;
  try {
    await api.delete(`/assignments/${a.id}`);
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

onMounted(load);
</script>

<template>
  <h1>มอบหมายกรรมการผู้ประเมิน</h1>
  <div class="msg error" v-if="error">{{ error }}</div>
  <div class="msg success" v-if="okMsg">{{ okMsg }}</div>

  <div class="row">
    <div><label>ช่วงเวลาการประเมิน</label>
      <select v-model="periodId" @change="load">
        <option v-for="p in periods" :key="p.id" :value="p.id">{{ p.name }}</option>
      </select>
    </div>
  </div>

  <div class="card">
    <h3>เพิ่มการมอบหมาย</h3>
    <form class="row" @submit.prevent="create">
      <div><label>ผู้รับการประเมิน</label>
        <select v-model="form.evaluatee_id">
          <option value="">-- เลือก --</option>
          <option v-for="u in evaluatees" :key="u.id" :value="u.id">{{ u.full_name }}</option>
        </select>
      </div>
      <div><label>กรรมการ</label>
        <select v-model="form.committee_id">
          <option value="">-- เลือก --</option>
          <option v-for="u in committees" :key="u.id" :value="u.id">{{ u.full_name }}</option>
        </select>
      </div>
      <div><label>บทบาท</label>
        <select v-model="form.committee_role">
          <option value="president">ประธานกรรมการ</option>
          <option value="member">กรรมการร่วม</option>
        </select>
      </div>
      <button type="submit">มอบหมาย</button>
    </form>
  </div>

  <table>
    <thead>
      <tr><th>ผู้รับการประเมิน</th><th>กรรมการ</th><th>บทบาท</th><th>สถานะ</th><th></th></tr>
    </thead>
    <tbody>
      <tr v-for="a in assignments" :key="a.id">
        <td>{{ a.evaluatee_name }}</td>
        <td>{{ a.committee_name }}</td>
        <td>{{ a.committee_role === 'president' ? 'ประธาน' : 'กรรมการร่วม' }}</td>
        <td>
          <span class="badge" :class="a.evaluation_status === 'submitted' ? 'ok' : a.evaluation_status === 'draft' ? 'warn' : ''">
            {{ a.evaluation_status === 'submitted' ? 'ยืนยันผลแล้ว' : a.evaluation_status === 'draft' ? 'บันทึกร่าง' : 'ยังไม่เริ่ม' }}
          </span>
        </td>
        <td><button class="small red" @click="remove(a)">ลบ</button></td>
      </tr>
      <tr v-if="!assignments.length"><td colspan="5" class="muted">ยังไม่มีการมอบหมาย</td></tr>
    </tbody>
  </table>
</template>
