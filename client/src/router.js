import { createRouter, createWebHistory } from 'vue-router';
import { useAuth } from './store.js';

import Login from './views/Login.vue';
import Dashboard from './views/Dashboard.vue';
import ChangePassword from './views/ChangePassword.vue';
import MyProfile from './views/MyProfile.vue';
import Periods from './views/Periods.vue';
import Topics from './views/Topics.vue';
import Users from './views/Users.vue';
import Assignments from './views/Assignments.vue';
import Track from './views/Track.vue';
import ReportDetail from './views/ReportDetail.vue';
import Backup from './views/Backup.vue';
import MyAssessment from './views/MyAssessment.vue';
import CommitteeList from './views/CommitteeList.vue';
import CommitteeScore from './views/CommitteeScore.vue';

const routes = [
  { path: '/login', component: Login, meta: { public: true } },
  { path: '/', component: Dashboard },
  { path: '/change-password', component: ChangePassword },
  { path: '/profile', component: MyProfile },

  { path: '/periods', component: Periods, meta: { roles: ['personnel'] } },
  { path: '/topics', component: Topics, meta: { roles: ['personnel'] } },
  { path: '/users', component: Users, meta: { roles: ['personnel'] } },
  { path: '/assignments', component: Assignments, meta: { roles: ['personnel'] } },
  { path: '/track', component: Track, meta: { roles: ['personnel'] } },
  { path: '/report/:id', component: ReportDetail, meta: { roles: ['personnel', 'committee', 'evaluatee'] } },
  { path: '/backup', component: Backup, meta: { roles: ['personnel'] } },

  { path: '/my-assessment', component: MyAssessment, meta: { roles: ['evaluatee'] } },
  { path: '/committee', component: CommitteeList, meta: { roles: ['committee'] } },
  { path: '/committee/:id', component: CommitteeScore, meta: { roles: ['committee'] } },
];

const router = createRouter({ history: createWebHistory(), routes });

router.beforeEach((to) => {
  const auth = useAuth();
  if (to.meta.public) return true;
  if (!auth.isLogged) return '/login';
  if (auth.user?.must_change_password && to.path !== '/change-password') return '/change-password';
  if (to.meta.roles && !to.meta.roles.includes(auth.role)) return '/';
  return true;
});

export default router;
