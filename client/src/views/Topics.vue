<script setup>
import { computed, onMounted, ref } from 'vue';
import api, { errMsg } from '../api.js';

const periods = ref([]);
const periodId = ref(null);
const topics = ref([]);
const indicators = ref([]);
const error = ref('');
const okMsg = ref('');

const topicForm = ref({ id: null, name: '', description: '', sort_order: 0 });
const indForm = ref({
  id: null, topic_id: null, name: '', detail: '', weight: 1,
  eval_type: 'scale', evidence_type: 'none', sort_order: 0,
});

const indicatorsOf = (topicId) => indicators.value.filter((i) => i.topic_id === topicId);
const totalWeight = computed(() => indicators.value.reduce((s, i) => s + Number(i.weight), 0));

async function loadPeriods() {
  const { data } = await api.get('/periods');
  periods.value = data.data;
  if (!periodId.value && periods.value.length) periodId.value = periods.value[0].id;
}

async function load() {
  if (!periodId.value) return;
  try {
    const [t, i] = await Promise.all([
      api.get('/topics', { params: { periodId: periodId.value } }),
      api.get('/indicators', { params: { periodId: periodId.value } }),
    ]);
    topics.value = t.data.data;
    indicators.value = i.data.data;
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function saveTopic() {
  error.value = '';
  okMsg.value = '';
  try {
    if (topicForm.value.id) await api.put(`/topics/${topicForm.value.id}`, topicForm.value);
    else await api.post('/topics', { ...topicForm.value, period_id: periodId.value });
    okMsg.value = 'บันทึกหัวข้อสำเร็จ';
    topicForm.value = { id: null, name: '', description: '', sort_order: 0 };
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

function editTopic(t) {
  topicForm.value = { id: t.id, name: t.name, description: t.description || '', sort_order: t.sort_order };
}

async function removeTopic(t) {
  if (!confirm(`ลบหัวข้อ "${t.name}" พร้อมตัวชี้วัดทั้งหมด?`)) return;
  try {
    await api.delete(`/topics/${t.id}`);
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function saveIndicator() {
  error.value = '';
  okMsg.value = '';
  try {
    if (indForm.value.id) await api.put(`/indicators/${indForm.value.id}`, indForm.value);
    else await api.post('/indicators', indForm.value);
    okMsg.value = 'บันทึกตัวชี้วัดสำเร็จ';
    indForm.value = { id: null, topic_id: null, name: '', detail: '', weight: 1, eval_type: 'scale', evidence_type: 'none', sort_order: 0 };
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

function editIndicator(i) {
  indForm.value = {
    id: i.id, topic_id: i.topic_id, name: i.name, detail: i.detail || '',
    weight: i.weight, eval_type: i.eval_type, evidence_type: i.evidence_type, sort_order: i.sort_order,
  };
}

async function removeIndicator(i) {
  if (!confirm(`ลบตัวชี้วัด "${i.name}"?`)) return;
  try {
    await api.delete(`/indicators/${i.id}`);
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

const evidenceLabel = { none: 'ไม่บังคับ', file: 'แนบไฟล์ PDF/รูปภาพ', url: 'แนบ URL', both: 'ไฟล์หรือ URL' };

onMounted(async () => {
  try {
    await loadPeriods();
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
});
</script>

<template>
  <h1>หัวข้อและตัวชี้วัด</h1>
  <div class="msg error" v-if="error">{{ error }}</div>
  <div class="msg success" v-if="okMsg">{{ okMsg }}</div>

  <div class="row">
    <div><label>ช่วงเวลาการประเมิน</label>
      <select v-model="periodId" @change="load">
        <option v-for="p in periods" :key="p.id" :value="p.id">{{ p.name }}</option>
      </select>
    </div>
    <span class="muted">น้ำหนักรวม {{ totalWeight }}</span>
  </div>

  <div class="card">
    <h3>{{ topicForm.id ? 'แก้ไขหัวข้อ' : 'เพิ่มหัวข้อการประเมิน' }}</h3>
    <form class="row" @submit.prevent="saveTopic">
      <div><label>ชื่อหัวข้อ</label><input v-model="topicForm.name" required /></div>
      <div><label>รายละเอียด</label><input v-model="topicForm.description" /></div>
      <div><label>ลำดับ</label><input v-model.number="topicForm.sort_order" type="number" style="width: 80px" /></div>
      <button type="submit">{{ topicForm.id ? 'บันทึก' : 'เพิ่มหัวข้อ' }}</button>
    </form>
  </div>

  <div class="card">
    <h3>{{ indForm.id ? 'แก้ไขตัวชี้วัด' : 'เพิ่มตัวชี้วัด' }}</h3>
    <form class="row" @submit.prevent="saveIndicator">
      <div><label>หัวข้อ</label>
        <select v-model="indForm.topic_id" required>
          <option :value="null" disabled>- เลือกหัวข้อ -</option>
          <option v-for="t in topics" :key="t.id" :value="t.id">{{ t.name }}</option>
        </select>
      </div>
      <div><label>ชื่อตัวชี้วัด</label><input v-model="indForm.name" required /></div>
      <div><label>รายละเอียด</label><input v-model="indForm.detail" /></div>
      <div><label>น้ำหนัก</label><input v-model.number="indForm.weight" type="number" min="0.5" step="0.5" style="width: 80px" required /></div>
      <div><label>รูปแบบ</label>
        <select v-model="indForm.eval_type">
          <option value="scale">สเกล 1-4</option>
          <option value="yesno">มี/ไม่มี</option>
        </select>
      </div>
      <div><label>หลักฐาน</label>
        <select v-model="indForm.evidence_type">
          <option value="none">ไม่บังคับ</option>
          <option value="file">ไฟล์</option>
          <option value="url">URL</option>
          <option value="both">ไฟล์หรือ URL</option>
        </select>
      </div>
      <button type="submit">{{ indForm.id ? 'บันทึกตัวชี้วัด' : 'เพิ่มตัวชี้วัด' }}</button>
    </form>
    <p class="muted">
      ระดับคะแนน: 1 = ต่ำกว่าที่คาดหวังมาก, 2 = ต่ำกว่าที่คาดหวัง,
      3 = ตามที่คาดหวัง, 4 = สูงกว่าที่คาดหวัง
    </p>
  </div>

  <div class="card" v-for="t in topics" :key="t.id">
    <div class="row" style="justify-content: space-between">
      <div>
        <h3>{{ t.name }} <span class="muted">({{ t.description }})</span></h3>
      </div>
      <div>
        <button class="small gray" @click="editTopic(t)">แก้ไขหัวข้อ</button>
        <button class="small red" @click="removeTopic(t)">ลบหัวข้อ</button>
      </div>
    </div>

    <table>
      <thead>
        <tr><th>ตัวชี้วัด</th><th>น้ำหนัก</th><th>รูปแบบ</th><th>หลักฐาน</th><th></th></tr>
      </thead>
      <tbody>
        <tr v-for="i in indicatorsOf(t.id)" :key="i.id">
          <td>
            <strong>{{ i.name }}</strong>
            <div class="muted">{{ i.detail }}</div>
          </td>
          <td>{{ i.weight }}</td>
          <td>{{ i.eval_type === 'yesno' ? 'มี/ไม่มี' : 'สเกล 1-4' }}</td>
          <td>{{ evidenceLabel[i.evidence_type] }}</td>
          <td>
            <button class="small gray" @click="editIndicator(i)">แก้ไข</button>
            <button class="small red" @click="removeIndicator(i)">ลบ</button>
          </td>
        </tr>
        <tr v-if="!indicatorsOf(t.id).length"><td colspan="5" class="muted">ยังไม่มีตัวชี้วัด</td></tr>
      </tbody>
    </table>

    <p class="muted">ระดับคะแนน: 1 = ต่ำกว่าที่คาดหวังมาก, 2 = ต่ำกว่าที่คาดหวัง, 3 = ตามที่คาดหวัง, 4 = สูงกว่าที่คาดหวัง</p>
  </div>
  <p v-if="!topics.length" class="muted">ยังไม่มีหัวข้อการประเมินในช่วงเวลานี้</p>
</template>
