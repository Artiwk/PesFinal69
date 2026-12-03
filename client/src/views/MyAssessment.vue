<script setup>
import { onMounted, ref } from 'vue';
import api, { errMsg } from '../api.js';
import { useAuth } from '../store.js';

const auth = useAuth();
const periods = ref([]);
const periodId = ref(null);
const data = ref(null);
const error = ref('');
const okMsg = ref('');
const forms = ref({}); // ฟอร์มรายการหลักฐาน แยกตาม indicator id

function formOf(i) {
  return forms.value[i.id] || { id: null, detail: '', evidence_url: '', file_name: '', file_path: '' };
}

function fillForms() {
  for (const t of data.value?.topics || []) {
    for (const i of t.indicators) {
      if (!forms.value[i.id]) {
        forms.value[i.id] = { id: null, detail: '', evidence_url: '', file_name: '', file_path: '' };
      }
    }
  }
}

const optionsOf = (i) => (i.eval_type === 'yesno' ? [1, 0] : [1, 2, 3, 4]);
const labelOf = (i, n) => {
  if (i.eval_type === 'yesno') return n === 1 ? '1 = มี' : '0 = ไม่มี';
  return `${n} = ${['', 'ต่ำกว่ามาก', 'ต่ำกว่าที่คาดหวัง', 'ตามที่คาดหวัง', 'สูงกว่าที่คาดหวัง'][n]}`;
};

async function loadPeriods() {
  const { data: res } = await api.get('/periods');
  periods.value = res.data;
  if (!periodId.value && periods.value.length) periodId.value = periods.value[0].id;
}

async function load() {
  if (!periodId.value) return;
  error.value = '';
  try {
    const { data: res } = await api.get('/my/assessment', { params: { periodId: periodId.value } });
    data.value = res.data;
    fillForms();
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function saveScore(ind, value) {
  if (value === '') return;
  error.value = '';
  okMsg.value = '';
  try {
    await api.put(`/my/assessments/${ind.id}`, {
      self_score: Number(value),
      period_id: data.value.period.id,
    });
    ind.self_score = Number(value);
    const { data: res } = await api.get('/my/progress', { params: { periodId: periodId.value } });
    data.value.progress = res.data.progress;
    okMsg.value = 'บันทึกคะแนนประเมินตนเองสำเร็จ';
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function uploadFile(ind, event) {
  const file = event.target.files?.[0];
  if (!file) return;
  error.value = '';
  try {
    const fd = new FormData();
    fd.append('file', file);
    const { data: res } = await api.post('/uploads', fd);
    const f = forms.value[ind.id];
    f.file_name = res.data.file_name;
    f.file_path = res.data.file_path;
    okMsg.value = 'อัปโหลดไฟล์สำเร็จ';
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function saveItem(ind) {
  const f = forms.value[ind.id];
  if (!f.detail.trim()) return;
  error.value = '';
  okMsg.value = '';
  try {
    const body = {
      detail: f.detail,
      evidence_url: f.evidence_url || null,
      file_name: f.file_name || null,
      file_path: f.file_path || null,
      period_id: data.value.period.id,
    };
    if (f.id) await api.put(`/my/items/${f.id}`, body);
    else await api.post(`/my/assessments/${ind.id}/items`, body);
    okMsg.value = f.id ? 'แก้ไขรายละเอียดสำเร็จ' : 'เพิ่มรายละเอียดสำเร็จ';
    forms.value[ind.id] = { id: null, detail: '', evidence_url: '', file_name: '', file_path: '' };
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

function editItem(ind, item) {
  forms.value[ind.id] = {
    id: item.id, detail: item.detail || '', evidence_url: item.evidence_url || '',
    file_name: item.file_name || '', file_path: item.file_path || '',
  };
}

function resetForm(ind) {
  forms.value[ind.id] = { id: null, detail: '', evidence_url: '', file_name: '', file_path: '' };
}

async function removeItem(ind, item) {
  if (!confirm('ลบรายการนี้?')) return;
  try {
    await api.delete(`/my/items/${item.id}`, { params: { periodId: data.value.period.id } });
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

function downloadPdf() {
  api.get(`/reports/evaluatees/${auth.user.id}/pdf`, { responseType: 'blob' })
    .then((res) => {
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'my-evaluation.pdf';
      a.click();
      URL.revokeObjectURL(url);
    })
    .catch((e) => (error.value = errMsg(e)));
}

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
  <h1>ประเมินตนเอง</h1>
  <div class="msg error" v-if="error">{{ error }}</div>
  <div class="msg success" v-if="okMsg">{{ okMsg }}</div>

  <div class="row" v-if="data">
    <div><label>ช่วงเวลาการประเมิน</label>
      <select v-model="periodId" @change="load">
        <option v-for="p in periods" :key="p.id" :value="p.id">{{ p.name }}</option>
      </select>
    </div>
    <span class="badge" :class="data.is_open ? 'ok' : 'warn'">
      {{ data.is_open ? 'เปิดให้ประเมิน' : 'ปิดการประเมิน' }}
    </span>
    <button class="gray" @click="downloadPdf">Export PDF</button>
  </div>

  <div class="card" v-if="data">
    <strong>ความคืบหน้า {{ data.progress.percent }}% ({{ data.progress.done }}/{{ data.progress.total }} ตัวชี้วัด)</strong>
    <div class="progress"><span :style="{ width: data.progress.percent + '%' }"></span></div>
    <p class="muted">กรอกคะแนนประเมินตนเองและแนบหลักฐานให้ครบทุกตัวชี้วัดก่อนปิดช่วงเวลา</p>
  </div>

  <div class="card" v-for="t in data?.topics || []" :key="t.id">
    <h3>{{ t.name }} <span class="muted">{{ t.description }}</span></h3>

    <div v-for="i in t.indicators" :key="i.id" style="border-top: 1px solid #eee; padding: 10px 0">
      <strong>{{ i.name }}</strong> <span class="muted">(น้ำหนัก {{ i.weight }})</span>
      <div class="muted">{{ i.detail }}</div>

      <div class="row" style="margin-top: 8px">
        <div><label>คะแนนประเมินตนเอง</label>
          <select :value="i.self_score ?? ''" :disabled="!data.is_open" @change="saveScore(i, $event.target.value)">
            <option value="">- เลือก -</option>
            <option v-for="n in optionsOf(i)" :key="n" :value="n">{{ labelOf(i, n) }}</option>
          </select>
        </div>
      </div>

      <ul class="items" v-if="i.items.length">
        <li v-for="it in i.items" :key="it.id">
          {{ it.detail }}
          <a v-if="it.evidence_url" :href="it.evidence_url" target="_blank">[URL]</a>
          <a v-if="it.file_path" :href="it.file_path" target="_blank">[{{ it.file_name || 'ไฟล์' }}]</a>
          <template v-if="data.is_open">
            <button class="small gray" @click="editItem(i, it)">แก้ไข</button>
            <button class="small red" @click="removeItem(i, it)">ลบ</button>
          </template>
        </li>
      </ul>

      <form class="row" style="margin-top: 8px" @submit.prevent="saveItem(i)">
        <div><label>รายละเอียด/หลักฐาน</label>
          <input v-model="formOf(i).detail" required :disabled="!data.is_open" />
        </div>
        <div><label>URL อ้างอิง (ถ้ามี)</label>
          <input v-model="formOf(i).evidence_url" :disabled="!data.is_open" />
        </div>
        <div><label>แนบไฟล์ PDF/รูป</label>
          <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" :disabled="!data.is_open" @change="uploadFile(i, $event)" />
          <div class="muted" v-if="formOf(i).file_name">แนบแล้ว: {{ formOf(i).file_name }}</div>
        </div>
        <button type="submit" :disabled="!data.is_open">{{ formOf(i).id ? 'บันทึก' : 'เพิ่มรายการ' }}</button>
        <button v-if="formOf(i).id" type="button" class="gray" @click="resetForm(i)">ยกเลิก</button>
      </form>

      <div v-if="i.committee_comments && i.committee_comments.length" style="margin-top: 8px">
        <label>ความคิดเห็นกรรมการ</label>
        <div v-for="(c, idx) in i.committee_comments" :key="idx" class="muted">
          {{ c.committee_name }} ({{ c.committee_role === 'president' ? 'ประธาน' : 'กรรมการ' }}):
          {{ c.score }} คะแนน {{ c.comment ? '- ' + c.comment : '' }}
        </div>
      </div>
    </div>
  </div>

  <div class="card" v-if="data?.committee_comments?.length">
    <h3>ความคิดเห็นสรุปของกรรมการ (ที่ยืนยันผลแล้ว)</h3>
    <div v-for="c in data.committee_comments" :key="c.assignment_id">
      <strong>{{ c.committee_name }}</strong>
      ({{ c.committee_role === 'president' ? 'ประธาน' : 'กรรมการ' }}): {{ c.summary_comment }}
    </div>
  </div>

  <p v-if="data && !data.topics.length" class="muted">ยังไม่มีหัวข้อการประเมินในช่วงเวลานี้</p>
</template>
