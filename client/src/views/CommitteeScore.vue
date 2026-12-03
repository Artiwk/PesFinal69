<script setup>
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import api, { errMsg } from '../api.js';

const route = useRoute();
const data = ref(null);
const scores = ref({});
const comments = ref({});
const summary = ref('');
const signaturePath = ref('');
const error = ref('');
const okMsg = ref('');
const busy = ref(false);

const optionsOf = (i) => (i.eval_type === 'yesno' ? [1, 0] : [1, 2, 3, 4]);
const labelOf = (i, n) => {
  if (i.eval_type === 'yesno') return n === 1 ? '1 = มี' : '0 = ไม่มี';
  return `${n} = ${['', 'ต่ำกว่ามาก', 'ต่ำกว่าที่คาดหวัง', 'ตามที่คาดหวัง', 'สูงกว่าที่คาดหวัง'][n]}`;
};
const locked = () => data.value?.assignment.status === 'submitted';

async function load() {
  try {
    const { data: res } = await api.get(`/committee/assignments/${route.params.id}`);
    data.value = res.data;
    summary.value = res.data.evaluation?.summary_comment || '';
    signaturePath.value = res.data.evaluation?.signature_path || '';
    for (const t of res.data.topics) {
      for (const i of t.indicators) {
        scores.value[i.id] = i.committee_score ?? '';
        comments.value[i.id] = i.committee_comment || '';
      }
    }
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function saveScore(ind) {
  error.value = '';
  okMsg.value = '';
  if (scores.value[ind.id] === '') {
    error.value = 'กรุณาเลือกคะแนน';
    return;
  }
  try {
    await api.put(`/committee/assignments/${route.params.id}/scores/${ind.id}`, {
      score: Number(scores.value[ind.id]),
      comment: comments.value[ind.id] || null,
    });
    okMsg.value = 'บันทึกคะแนนสำเร็จ';
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function uploadSignature(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  error.value = '';
  try {
    const fd = new FormData();
    fd.append('file', file);
    const { data: res } = await api.post('/uploads', fd);
    signaturePath.value = res.data.file_path;
    await api.put(`/committee/assignments/${route.params.id}`, {
      summary_comment: summary.value,
      signature_path: signaturePath.value,
    });
    okMsg.value = 'อัปโหลดลายเซ็นสำเร็จ';
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function saveSummary() {
  error.value = '';
  okMsg.value = '';
  try {
    await api.put(`/committee/assignments/${route.params.id}`, {
      summary_comment: summary.value,
      signature_path: signaturePath.value || null,
    });
    okMsg.value = 'บันทึกความคิดเห็น/ลายเซ็นสำเร็จ';
    await load();
  } catch (e) {
    error.value = errMsg(e);
  }
}

async function submit() {
  if (!confirm('ยืนยันส่งผลการประเมิน? หลังส่งแล้วจะแก้ไขไม่ได้')) return;
  error.value = '';
  okMsg.value = '';
  busy.value = true;
  try {
    await api.post(`/committee/assignments/${route.params.id}/submit`);
    okMsg.value = 'ยืนยันและส่งผลการประเมินสำเร็จ';
    await load();
  } catch (e) {
    error.value = errMsg(e);
  } finally {
    busy.value = false;
  }
}

onMounted(load);
</script>

<template>
  <h1>ให้คะแนนการประเมิน</h1>
  <div class="msg error" v-if="error">{{ error }}</div>
  <div class="msg success" v-if="okMsg">{{ okMsg }}</div>

  <template v-if="data">
    <div class="card">
      <strong>{{ data.assignment.evaluatee_name }}</strong>
      <div class="muted">{{ data.assignment.position }} | {{ data.assignment.department }}</div>
      <div class="muted">ช่วงเวลา: {{ data.assignment.period_name }} ({{ data.assignment.start_date }} - {{ data.assignment.end_date }})</div>
      <div class="row" style="margin-top: 8px">
        <span><span class="badge" :class="locked() ? 'ok' : 'warn'">{{ locked() ? 'ยืนยันผลแล้ว' : 'ยังไม่ยืนยัน' }}</span></span>
        <span>ให้คะแนนแล้ว {{ data.scored }}/{{ data.total_indicators }}</span>
        <span>คะแนนรวม {{ data.percent }}%</span>
      </div>
    </div>

    <div class="card" v-for="t in data.topics" :key="t.id">
      <h3>{{ t.name }}</h3>
      <div v-for="i in t.indicators" :key="i.id" style="border-top: 1px solid #eee; padding: 10px 0">
        <strong>{{ i.name }}</strong> <span class="muted">(น้ำหนัก {{ i.weight }})</span>
        <div class="muted">{{ i.detail }}</div>
        <div class="muted">
          ประเมินตนเอง: {{ i.self_score ?? '-' }} คะแนน
          <template v-if="i.self_score !== null && i.self_score !== undefined">
            | ร้อยละ {{ Math.round((i.self_score / (i.eval_type === 'yesno' ? 1 : 4)) * 1000) / 10 }}%
          </template>
        </div>

        <ul class="items" v-if="i.items.length">
          <li v-for="it in i.items" :key="it.id">
            {{ it.detail }}
            <a v-if="it.evidence_url" :href="it.evidence_url" target="_blank">[URL]</a>
            <a v-if="it.file_path" :href="it.file_path" target="_blank">[{{ it.file_name || 'ไฟล์' }}]</a>
          </li>
        </ul>
        <div v-else class="muted">ไม่มีหลักฐาน</div>

        <div class="row" style="margin-top: 8px">
          <div><label>คะแนน</label>
            <select v-model="scores[i.id]" :disabled="locked()">
              <option value="">- เลือก -</option>
              <option v-for="n in optionsOf(i)" :key="n" :value="n">{{ labelOf(i, n) }}</option>
            </select>
          </div>
          <div style="flex: 1"><label>ความคิดเห็น</label>
            <input v-model="comments[i.id]" :disabled="locked()" />
          </div>
          <button :disabled="locked()" @click="saveScore(i)">บันทึก</button>
        </div>
      </div>
    </div>

    <div class="card">
      <h3>สรุปผลการประเมิน</h3>
      <label>ความคิดเห็นสรุป</label>
      <textarea v-model="summary" rows="3" style="width: 100%" :disabled="locked()"></textarea>

      <div class="row" style="margin-top: 8px">
        <div>
          <label>ลายเซ็น (รูปภาพ)</label>
          <input type="file" accept=".png,.jpg,.jpeg,.webp" :disabled="locked()" @change="uploadSignature" />
        </div>
        <img v-if="signaturePath" :src="signaturePath" alt="ลายเซ็น" style="max-height: 60px" />
        <button class="gray" :disabled="locked()" @click="saveSummary">บันทึกความคิดเห็น/ลายเซ็น</button>
      </div>

      <div style="margin-top: 12px">
        <button :disabled="locked() || busy" @click="submit">
          {{ busy ? 'กำลังส่ง...' : 'ยืนยันและส่งผลการประเมิน' }}
        </button>
      </div>
      <p class="muted">ต้องให้คะแนนครบทุกตัวชี้วัด กรอกความคิดเห็นสรุป และแนบลายเซ็นก่อนส่งผล</p>
    </div>
  </template>
</template>
