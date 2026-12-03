<script setup>
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from './store.js';

const auth = useAuth();
const router = useRouter();
const roleName = { personnel: 'ฝ่ายบุคลากร', evaluatee: 'ผู้รับการประเมิน', committee: 'กรรมการผู้ประเมิน' };

const menus = computed(() => {
  if (auth.role === 'personnel') {
    return [
      { to: '/', label: 'แดชบอร์ด' },
      { to: '/periods', label: 'ช่วงเวลา' },
      { to: '/topics', label: 'หัวข้อ/ตัวชี้วัด' },
      { to: '/users', label: 'ผู้ใช้งาน' },
      { to: '/assignments', label: 'มอบหมายกรรมการ' },
      { to: '/track', label: 'ติดตาม/รายงาน' },
      { to: '/backup', label: 'สำรองข้อมูล' },
    ];
  }
  if (auth.role === 'evaluatee') {
    return [
      { to: '/', label: 'แดชบอร์ด' },
      { to: '/my-assessment', label: 'ประเมินตนเอง' },
      { to: '/profile', label: 'ข้อมูลส่วนตัว' },
    ];
  }
  return [
    { to: '/', label: 'แดชบอร์ด' },
    { to: '/committee', label: 'รายการที่ต้องประเมิน' },
  ];
});

function logout() {
  auth.logout();
  router.push('/login');
}
</script>

<template>
  <header v-if="auth.isLogged" class="topbar">
    <strong>ระบบประเมินบุคลากร</strong>
    <nav>
      <RouterLink v-for="m in menus" :key="m.to" :to="m.to">{{ m.label }}</RouterLink>
    </nav>
    <div class="user">
      {{ auth.user?.full_name }} ({{ roleName[auth.role] }})
      <button class="small" @click="logout">ออกจากระบบ</button>
    </div>
  </header>
  <main class="container">
    <RouterView />
  </main>
</template>
