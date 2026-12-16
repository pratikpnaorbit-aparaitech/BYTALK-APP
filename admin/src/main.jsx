import React, { useEffect, useState, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import {
  LayoutDashboard,
  LayoutGrid,
  Users,
  CreditCard,
  Headphones,
  ShieldAlert,
  History,
  RefreshCw,
  UserX,
  UserCheck,
  Crown,
  Search,
  PlusCircle,
  IndianRupee,
  Sparkles,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  ToggleLeft,
  ToggleRight,
  Check,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ExternalLink,
  Layers,
  SlidersHorizontal,
  AlertTriangle,
  Lock,
  Unlock,
  House,
  LogOut,
} from 'lucide-react';
import './style.css';

const ADMIN_TOKEN_KEY = 'bytalk_admin_token';
const ADMIN_BASE_KEY = 'bytalk_admin_api_base';

const configuredApiUrl = import.meta.env.VITE_API_URL;
const isLocalAdminHost = typeof window !== 'undefined'
  && /^(localhost|127\.0\.0\.1|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(window.location.hostname);
const API = (() => {
  if (configuredApiUrl) return configuredApiUrl.replace(/\/+$/, '');
  if (typeof window !== 'undefined') {
    if (isLocalAdminHost && window.location.port !== '4000') {
      return `http://${window.location.hostname}:4000`;
    }
    return window.location.origin;
  }
  return 'http://localhost:4000';
})();

const PRESET_COLORS = [
  { label: 'Purple', color: '#8B5CF6', bgColor: '#F5F3FF' },
  { label: 'Blue', color: '#3B82F6', bgColor: '#EFF6FF' },
  { label: 'Green', color: '#10B981', bgColor: '#ECFDF5' },
  { label: 'Amber', color: '#F59E0B', bgColor: '#FEF3C7' },
  { label: 'Cyan', color: '#06B6D4', bgColor: '#ECFEFF' },
  { label: 'Pink', color: '#EC4899', bgColor: '#FDF2F8' },
  { label: 'Indigo', color: '#6366F1', bgColor: '#EEF2FF' },
  { label: 'Emerald', color: '#059669', bgColor: '#F0FDF4' },
];

const PRESET_ICONS = [
  'chatbubbles', 'sunny', 'school', 'balloon', 'airplane',
  'musical-notes', 'person', 'briefcase', 'ribbon', 'rocket',
  'star', 'heart', 'flame', 'book', 'globe'
];

const PRESET_GRAPHICS = [
  { id: 'people_chatting', label: 'People Chatting (Table & Coffee)' },
  { id: 'person_walking', label: 'Morning Walk (City & Sun)' },
  { id: 'classroom_board', label: 'Classroom & Board (Vocabulary)' },
  { id: 'child_balloon', label: 'Child with Balloon (Memory)' },
  { id: 'travel_world', label: 'Airplane & Globe (Travel)' },
  { id: 'headphones_music', label: 'Headphones & Notes (Music)' },
  { id: 'interview_handshake', label: 'Interview Handshake (Self Intro)' },
  { id: 'job_interview', label: 'Briefcase (Job Interview)' },
  { id: 'strengths_weaknesses', label: 'Ribbon & Medal (Strengths)' },
  { id: 'career_aspirations', label: 'Rocket Launch (Career Goals)' },
];

const EMPTY_HOME_CARD_FORM = {
  title: '',
  category: 'General',
  level: 'Easy',
  graphic: '',
  icon: 'chatbubbles',
  color: '#8B5CF6',
  bgColor: '#F5F3FF',
  starterPrompt: '',
  imageUrl: '',
  imageData: '',
};

const MAX_HOME_CARD_IMAGE_BYTES = 5 * 1024 * 1024;
const ACCEPTED_HOME_CARD_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

function newHomeContentId(prefix) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function App() {
  const [adminToken, setAdminToken] = useState(() => (
    typeof localStorage !== 'undefined' ? (localStorage.getItem(ADMIN_TOKEN_KEY) || '') : ''
  ));
  const [adminApiBase, setAdminApiBase] = useState(() => (
    typeof localStorage !== 'undefined' ? (localStorage.getItem(ADMIN_BASE_KEY) ?? API) : API
  ));
  const [adminUsername, setAdminUsername] = useState('');
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginSubmitting, setLoginSubmitting] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [tab, setTab] = useState('Overview');
  const [stats, setStats] = useState({});
  const [users, setUsers] = useState([]);
  const [subscriptions, setSubscriptions] = useState([]);
  const [plans, setPlans] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [reports, setReports] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [homepageCards, setHomepageCards] = useState([]);
  const [homeContent, setHomeContent] = useState({ sections: [] });
  const [homeContentSubmitting, setHomeContentSubmitting] = useState(false);
  const [showHomeCardModal, setShowHomeCardModal] = useState(false);
  const [editingHomeTopicId, setEditingHomeTopicId] = useState(null);
  const [homeCardForm, setHomeCardForm] = useState({ ...EMPTY_HOME_CARD_FORM });
  const [homeCardImageReading, setHomeCardImageReading] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const [showDeleteUserModal, setShowDeleteUserModal] = useState(false);
  const [deletingUser, setDeletingUser] = useState(null);
  const [userDeleting, setUserDeleting] = useState(false);

  const activeAdminApiBase = adminApiBase !== null && adminApiBase !== undefined ? adminApiBase : API;

  const handleAdminLogout = (reason = '') => {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      localStorage.removeItem(ADMIN_BASE_KEY);
    }
    setAdminToken('');
    setAdminApiBase(API);
    setAdminUsername('');
    if (reason) setLoginError(reason);
  };

  const adminFetch = async (pathOrUrl, options = {}) => {
    const resolvedUrl = /^https?:\/\//i.test(pathOrUrl)
      ? pathOrUrl
      : `${activeAdminApiBase}${pathOrUrl}`;
    const token = adminToken || (typeof localStorage !== 'undefined' ? localStorage.getItem(ADMIN_TOKEN_KEY) || '' : '');
    const headers = {
      ...(options.headers || {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
    const res = await fetch(resolvedUrl, { ...options, headers });
    if (res.status === 401 && resolvedUrl.includes('/api/admin/') && !resolvedUrl.includes('/api/admin/login')) {
      handleAdminLogout('Session expired or unauthorized. Please sign in.');
    }
    return res;
  };

  async function handleAdminLogin(event) {
    event.preventDefault();
    setLoginError('');
    setLoginSubmitting(true);
    try {
      const candidateBases = [API, '', 'http://localhost:4000', 'http://127.0.0.1:4000'];
      let res = null;
      let data = null;
      let matchedBase = API;
      let lastErr = '';
      for (const base of candidateBases) {
        try {
          res = await fetch(`${base}/api/admin/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: loginUsername.trim(), password: loginPassword }),
          });
          data = await res.json().catch(() => ({}));
          if (res.ok || res.status === 400 || res.status === 401) {
            matchedBase = base;
            break;
          }
          lastErr = data?.error || `Server error (${res.status})`;
        } catch (err) {
          lastErr = err?.message || 'Backend unreachable';
        }
      }
      if (!res || !res.ok || !data?.token) {
        setLoginError(data?.error || lastErr || 'Invalid admin username or password.');
        return;
      }
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
        localStorage.setItem(ADMIN_BASE_KEY, matchedBase);
      }
      setAdminApiBase(matchedBase);
      setAdminUsername(data.admin?.username || loginUsername.trim());
      setAdminToken(data.token);
      setLoginPassword('');
    } finally {
      setLoginSubmitting(false);
    }
  }

  // Toast helper
  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  // Search & Filter state for Users tab
  const [userQuery, setUserQuery] = useState('');
  const [userPlanFilter, setUserPlanFilter] = useState('all');
  const [userStatusFilter, setUserStatusFilter] = useState('all');

  // Search & Filter state for Homepage Cards tab
  const [cardsQuery, setCardsQuery] = useState('');
  const [cardsStatusFilter, setCardsStatusFilter] = useState('all'); // all | published | hidden | pro | free
  const [cardsCategoryFilter, setCardsCategoryFilter] = useState('all'); // all | General | Vocabulary | Interview

  // Homepage Card Add / Edit Modal State
  const [showCardModal, setShowCardModal] = useState(false);
  const [editingCard, setEditingCard] = useState(null);
  const [cardSubmitting, setCardSubmitting] = useState(false);
  const [cardForm, setCardForm] = useState({
    id: '',
    title: '',
    subtitle: '',
    level: 'Easy',
    bars: 1,
    category: 'General',
    icon: 'chatbubbles',
    graphic: 'people_chatting',
    imageUrl: '',
    color: '#8B5CF6',
    bgColor: '#F5F3FF',
    starterPrompt: '',
    isPremium: false,
    linkedTopic: '',
    order: 1,
    published: true,
  });

  // Delete Card Confirmation Modal
  const [showDeleteCardModal, setShowDeleteCardModal] = useState(false);
  const [deletingCard, setDeletingCard] = useState(null);
  const [cardDeleting, setCardDeleting] = useState(false);

  // Live Phone Card Preview Modal
  const [showPreviewCardModal, setShowPreviewCardModal] = useState(false);
  const [previewingCard, setPreviewingCard] = useState(null);

  // Manual Grant PRO Modal State
  const [showGrantModal, setShowGrantModal] = useState(false);
  const [grantUserId, setGrantUserId] = useState('');
  const [grantPlanId, setGrantPlanId] = useState('3months');
  const [grantDuration, setGrantDuration] = useState('90');
  const [grantAmount, setGrantAmount] = useState('524.3');
  const [grantSubmitting, setGrantSubmitting] = useState(false);

  // Plan Add / Edit Modal State
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [planSubmitting, setPlanSubmitting] = useState(false);
  const [planForm, setPlanForm] = useState({
    id: '',
    name: '',
    duration: '',
    durationDays: 30,
    price: 399,
    originalPrice: 500,
    savings: '',
    badge: '',
    badgeColor: '#EA580C',
    badgeBg: '#FFEDD5',
    unitText: '',
    featuresText: '',
    active: true,
    order: 1,
  });

  async function load() {
    if (!adminToken) return;
    setLoading(true);
    try {
      const safeFetch = async (endpoint, fallback) => {
        const urlsToTry = Array.from(new Set([
          `${activeAdminApiBase}${endpoint}`,
          endpoint,
          `${API}${endpoint}`,
        ]));
        for (const u of urlsToTry) {
          try {
            const res = await adminFetch(u);
            if (res.status === 401 && endpoint.startsWith('/api/admin/')) {
              return fallback;
            }
            if (res.ok) return await res.json();
          } catch {}
        }
        return fallback;
      };

      const [sRes, uRes, subRes, pRes, rRes, repRes, audRes, hcRes, homeRes] = await Promise.all([
        safeFetch('/api/stats', {}),
        safeFetch('/api/admin/users', null).then(async (u) => u || await safeFetch('/api/users', [])),
        safeFetch('/api/admin/subscriptions', { subscriptions: [] }),
        safeFetch('/api/admin/plans', { plans: [] }),
        safeFetch('/api/rooms', []),
        safeFetch('/api/reports', []),
        safeFetch('/api/admin/audit', { auditLogs: [] }),
        safeFetch('/api/admin/homepage-cards', { cards: [] }),
        safeFetch('/api/admin/home-content', { sections: [] }),
      ]);

      const hasData =
        (sRes && Object.keys(sRes).length > 0) ||
        (Array.isArray(uRes) && uRes.length > 0) ||
        (pRes?.plans && pRes.plans.length > 0) ||
        (hcRes?.cards && hcRes.cards.length > 0);

      if (!hasData) {
        setError('Backend unreachable. Ensure backend is running on port 4000.');
      } else {
        setStats(sRes || {});
        setUsers(Array.isArray(uRes) ? uRes : []);
        setSubscriptions(subRes?.subscriptions || []);
        setPlans(pRes?.plans || []);
        setRooms(Array.isArray(rRes) ? rRes : []);
        setReports(Array.isArray(repRes) ? repRes : []);
        setAuditLogs(audRes?.auditLogs || []);
        setHomepageCards(hcRes?.cards || []);
        setHomeContent({ sections: Array.isArray(homeRes?.sections) ? homeRes.sections : [] });
        setError('');
      }
    } catch {
      setError('Backend unreachable. Ensure backend is running on port 4000.');
    } finally {
      setLoading(false);
    }
  }

  function updateHomeTopic(topicId, changes) {
    setHomeContent((current) => ({
      ...current,
      sections: current.sections.map((section) => ({
        ...section,
        topics: section.topics.map((topic) => topic.id === topicId ? { ...topic, ...changes } : topic),
      })),
    }));
  }

  function moveHomeItem(items, index, offset) {
    const targetIndex = index + offset;
    if (targetIndex < 0 || targetIndex >= items.length) return items;
    const updated = [...items];
    [updated[index], updated[targetIndex]] = [updated[targetIndex], updated[index]];
    return updated;
  }

  function moveHomeTopic(index, offset) {
    setHomeContent((current) => {
      const topics = current.sections.flatMap((section) => section.topics);
      return {
        sections: [{ id: 'home-cards', title: 'Home', enabled: true, topics: moveHomeItem(topics, index, offset) }],
      };
    });
  }

  function openAddHomeCard() {
    setEditingHomeTopicId(null);
    setHomeCardForm({ ...EMPTY_HOME_CARD_FORM });
    setShowHomeCardModal(true);
  }

  function chooseHomeCardImage(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!ACCEPTED_HOME_CARD_IMAGE_TYPES.has(file.type)) {
      setError('Choose a PNG, JPEG, or WebP image.');
      return;
    }
    if (file.size > MAX_HOME_CARD_IMAGE_BYTES) {
      setError('Home card images must be 5 MB or smaller.');
      return;
    }

    const reader = new FileReader();
    setHomeCardImageReading(true);
    reader.onerror = () => {
      setHomeCardImageReading(false);
      setError('Could not read the selected image.');
    };
    reader.onload = () => {
      setHomeCardImageReading(false);
      if (typeof reader.result !== 'string') {
        setError('Could not read the selected image.');
        return;
      }
      setHomeCardForm((current) => ({ ...current, imageData: reader.result }));
      setError('');
    };
    reader.readAsDataURL(file);
  }

  function openEditHomeCard(topic) {
    setEditingHomeTopicId(topic.id);
    setHomeCardForm({
      title: topic.title || '',
      category: topic.category || 'General',
      level: topic.level || 'Easy',
      graphic: topic.graphic || '',
      icon: topic.icon || 'chatbubbles',
      color: topic.color || '#8B5CF6',
      bgColor: topic.bgColor || '#F5F3FF',
      starterPrompt: topic.starterPrompt || '',
      imageUrl: topic.imageUrl || '',
      imageData: '',
    });
    setShowHomeCardModal(true);
  }

  async function saveHomeCard(event) {
    event.preventDefault();
    const { imageData, ...formValues } = homeCardForm;
    const card = {
      ...formValues,
      title: formValues.title.trim(),
      category: formValues.category.trim() || 'General',
      starterPrompt: formValues.starterPrompt.trim(),
    };
    if (!card.title || !card.starterPrompt) {
      alert('Card title and conversation starter are required.');
      return;
    }

    if (imageData) {
      setHomeContentSubmitting(true);
      try {
        const response = await adminFetch(`/api/admin/home-card-images`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: imageData }),
        });
        const result = await response.json();
        if (!response.ok) {
          setError(result.error || 'Failed to upload the card image.');
          return;
        }
        card.imageUrl = result.imageUrl;
      } catch {
        setError('Network error while uploading the card image.');
        return;
      } finally {
        setHomeContentSubmitting(false);
      }
    }

    let updatedSections;
    if (editingHomeTopicId) {
      updatedSections = homeContent.sections.map((section) => ({
        ...section,
        topics: section.topics.map((topic) => topic.id === editingHomeTopicId ? { ...topic, ...card } : topic),
      }));
    } else {
      const id = newHomeContentId('topic');
      const section = homeContent.sections[0] || { id: 'home-cards', title: 'Home', enabled: true, topics: [] };
      updatedSections = [{
        ...section,
        topics: [...(section.topics || []), { id, ...card, enabled: true }],
      }];
    }

    if (await persistHomeContent({ sections: updatedSections })) {
      setShowHomeCardModal(false);
    }
  }

  function removeHomeTopic(topicId) {
    setHomeContent((current) => ({
      sections: current.sections.map((section) => ({
        ...section,
        topics: section.topics.filter((topic) => topic.id !== topicId),
      })),
    }));
  }

  async function persistHomeContent(content, successMessage = '') {
    setHomeContentSubmitting(true);
    try {
      const response = await adminFetch(`/api/admin/home-content`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(content),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || 'Failed to publish home content.');
        return false;
      }
      setHomeContent(result.homeContent);
      setError('');
      if (successMessage) alert(successMessage);
      return true;
    } catch {
      setError('Network error while publishing home content.');
      return false;
    } finally {
      setHomeContentSubmitting(false);
    }
  }

  async function publishHomeContent() {
    await persistHomeContent(homeContent, 'Home page cards published.');
  }

  useEffect(() => {
    if (adminToken) {
      load();
    }
  }, [adminToken]);

  async function resolveReport(id, status = 'resolved', notes = '') {
    try {
      await adminFetch(`/api/reports/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, moderatorNotes: notes }),
      });
      load();
    } catch {
      alert('Failed to update report status.');
    }
  }

  async function toggleUserStatus(userId, currentStatus) {
    const nextStatus = currentStatus === 'suspended' ? 'active' : 'suspended';
    try {
      await adminFetch(`/api/admin/users/${userId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      load();
    } catch {
      alert('Failed to update user status.');
    }
  }

  async function confirmDeleteUser() {
    if (!deletingUser) return;
    setUserDeleting(true);
    try {
      const res = await adminFetch(`/api/admin/users/${deletingUser.id}`, {
        method: 'DELETE',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        showToast(`User "${deletingUser.name || deletingUser.email || deletingUser.id}" deleted permanently.`);
        setShowDeleteUserModal(false);
        setDeletingUser(null);
        load();
      } else {
        alert(data.error || 'Failed to delete user.');
      }
    } catch {
      alert('Network error while deleting user.');
    } finally {
      setUserDeleting(false);
    }
  }

  async function grantProAccess(userId, durationDays = 90, amount = 0, planId = '3months') {
    try {
      const res = await adminFetch(`/api/admin/subscriptions/grant`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, durationDays, amount, planId }),
      });
      if (res.ok) {
        alert('🎉 PRO subscription granted successfully!');
        setShowGrantModal(false);
        load();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to grant PRO.');
      }
    } catch {
      alert('Network error while granting PRO.');
    }
  }

  async function revokeProAccess(userId) {
    if (!confirm('Are you sure you want to revoke PRO subscription for this user?')) return;
    try {
      const res = await adminFetch(`/api/admin/subscriptions/revoke`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      if (res.ok) {
        alert('PRO subscription revoked.');
        load();
      } else {
        alert('Failed to revoke PRO subscription.');
      }
    } catch {
      alert('Network error while revoking PRO.');
    }
  }

  // --- PLAN MANAGEMENT HANDLERS ---
  function openAddPlanModal() {
    setEditingPlan(null);
    setPlanForm({
      id: '',
      name: '',
      duration: '',
      durationDays: 30,
      price: '',
      originalPrice: '',
      savings: '',
      badge: '',
      badgeColor: '#EA580C',
      badgeBg: '#FFEDD5',
      unitText: '',
      featuresText: [
        'Unlimited AI practice conversations',
        'HD 1-on-1 Video Calling with native speakers',
        'All interview & daily conversation topics',
        'Priority matching with global speakers',
        'One-time payment, no autopay',
      ].join('\n'),
      active: true,
      order: plans.length + 1,
    });
    setShowPlanModal(true);
  }

  function openEditPlanModal(p) {
    setEditingPlan(p);
    setPlanForm({
      id: p.id,
      name: p.name || p.duration,
      duration: p.duration || p.name,
      durationDays: p.durationDays || 30,
      price: p.price,
      originalPrice: p.originalPrice || '',
      savings: p.savings || '',
      badge: p.badge || '',
      badgeColor: p.badgeColor || '#EA580C',
      badgeBg: p.badgeBg || '#FFEDD5',
      unitText: p.unitText || '',
      featuresText: Array.isArray(p.features) ? p.features.join('\n') : '',
      active: p.active !== false,
      order: p.order ?? 1,
    });
    setShowPlanModal(true);
  }

  async function savePlan() {
    if (!planForm.name.trim()) {
      alert('Plan Name is required.');
      return;
    }
    if (planForm.price === '' || isNaN(Number(planForm.price)) || Number(planForm.price) < 0) {
      alert('Valid plan price in ₹ is required.');
      return;
    }
    setPlanSubmitting(true);
    try {
      const features = planForm.featuresText
        .split('\n')
        .map((f) => f.trim())
        .filter(Boolean);

      const priceNum = Number(planForm.price);
      const origNum = Number(planForm.originalPrice) || 0;
      let savingsCalc = planForm.savings.trim();
      if (!savingsCalc && origNum > priceNum) {
        savingsCalc = `Save ${Math.round((1 - priceNum / origNum) * 100)}%`;
      }

      const payload = {
        name: planForm.name.trim(),
        duration: planForm.duration.trim() || planForm.name.trim(),
        durationDays: Number(planForm.durationDays) || 30,
        price: priceNum,
        originalPrice: origNum,
        savings: savingsCalc,
        badge: planForm.badge.trim() || null,
        badgeColor: planForm.badgeColor,
        badgeBg: planForm.badgeBg,
        unitText: planForm.unitText.trim() || `/${planForm.duration.trim() || planForm.name.trim()}`,
        features: features.length > 0 ? features : [
          'Unlimited AI practice conversations',
          'HD 1-on-1 Video Calling',
          'All topics unlocked',
        ],
        order: Number(planForm.order) || 1,
        active: Boolean(planForm.active),
      };

      let res;
      if (editingPlan) {
        res = await adminFetch(`/api/admin/plans/${editingPlan.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        payload.id = planForm.id.trim() || planForm.name.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
        res = await adminFetch(`/api/admin/plans`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      if (res.ok) {
        showToast(editingPlan ? 'Plan updated successfully!' : 'New plan created successfully!');
        setShowPlanModal(false);
        load();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to save plan.');
      }
    } catch {
      alert('Network error while saving plan.');
    } finally {
      setPlanSubmitting(false);
    }
  }

  async function deletePlan(planId, planName) {
    if (!confirm(`Are you sure you want to permanently delete plan "${planName}" (${planId})? Learners will no longer see or purchase this plan.`)) return;
    try {
      const res = await adminFetch(`/api/admin/plans/${planId}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        showToast(`Plan "${planName}" deleted.`);
        load();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to delete plan.');
      }
    } catch {
      alert('Network error while deleting plan.');
    }
  }

  async function togglePlanActive(p) {
    try {
      const res = await adminFetch(`/api/admin/plans/${p.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ active: !p.active }),
      });
      if (res.ok) {
        load();
      } else {
        alert('Failed to update plan status.');
      }
    } catch {
      alert('Network error updating plan status.');
    }
  }

  // --- HOMEPAGE CARDS HANDLERS ---
  function openAddCardModal() {
    setEditingCard(null);
    const maxOrder = homepageCards.reduce((acc, c) => Math.max(acc, c.order || 0), 0);
    setCardForm({
      id: '',
      title: '',
      subtitle: '',
      level: 'Easy',
      bars: 1,
      category: 'General',
      icon: 'chatbubbles',
      graphic: 'people_chatting',
      imageUrl: '',
      color: '#8B5CF6',
      bgColor: '#F5F3FF',
      starterPrompt: "Let's have a friendly practice conversation!",
      isPremium: false,
      isLocked: false,
      linkedTopic: '',
      order: maxOrder + 1,
      published: true,
    });
    setShowCardModal(true);
  }

  function openEditCardModal(c) {
    setEditingCard(c);
    setCardForm({
      id: c.id,
      title: c.title || '',
      subtitle: c.subtitle || '',
      level: c.level || 'Easy',
      bars: c.bars || 1,
      category: c.category || 'General',
      icon: c.icon || 'chatbubbles',
      graphic: c.graphic || 'people_chatting',
      imageUrl: c.imageUrl || '',
      color: c.color || '#8B5CF6',
      bgColor: c.bgColor || '#F5F3FF',
      starterPrompt: c.starterPrompt || '',
      isPremium: Boolean(c.isLocked ?? c.isPremium),
      isLocked: Boolean(c.isLocked ?? c.isPremium),
      linkedTopic: c.linkedTopic || c.id,
      order: c.order ?? 1,
      published: c.published !== false,
    });
    setShowCardModal(true);
  }

  async function saveHomepageCard() {
    if (!cardForm.title.trim()) {
      alert('Card Title is required.');
      return;
    }
    setCardSubmitting(true);
    try {
      const lockVal = Boolean(cardForm.isLocked ?? cardForm.isPremium);
      const payload = {
        title: cardForm.title.trim(),
        subtitle: cardForm.subtitle.trim(),
        level: cardForm.level,
        bars: Number(cardForm.bars) || 1,
        category: cardForm.category.trim() || 'General',
        icon: cardForm.icon.trim() || 'chatbubbles',
        graphic: cardForm.graphic.trim() || 'people_chatting',
        imageUrl: cardForm.imageUrl.trim() || null,
        color: cardForm.color,
        bgColor: cardForm.bgColor,
        starterPrompt: cardForm.starterPrompt.trim(),
        isPremium: lockVal,
        isLocked: lockVal,
        linkedTopic: cardForm.linkedTopic.trim() || cardForm.id,
        order: Number(cardForm.order) || 1,
        published: Boolean(cardForm.published),
      };

      let res;
      if (editingCard) {
        res = await adminFetch(`/api/admin/homepage-cards/${editingCard.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } else {
        payload.id = cardForm.id.trim() || cardForm.title.trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
        res = await adminFetch(`/api/admin/homepage-cards`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      }

      if (res.ok) {
        showToast(editingCard ? 'Homepage card updated successfully!' : 'New homepage card created successfully!');
        setShowCardModal(false);
        load();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to save card.');
      }
    } catch {
      alert('Network error while saving card.');
    } finally {
      setCardSubmitting(false);
    }
  }

  async function toggleCardLocked(card) {
    try {
      const willLock = !(card.isLocked ?? card.isPremium);
      const res = await adminFetch(`/api/admin/homepage-cards/${card.id}/lock`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isLocked: willLock }),
      });
      if (res.ok) {
        showToast(willLock ? `Card "${card.title}" locked (requires PRO).` : `Card "${card.title}" unlocked for all learners!`);
        load();
      } else {
        alert('Failed to toggle card lock status.');
      }
    } catch {
      alert('Network error toggling card lock status.');
    }
  }

  async function toggleCardPublished(card) {
    try {
      const res = await adminFetch(`/api/admin/homepage-cards/${card.id}/publish`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ published: !card.published }),
      });
      if (res.ok) {
        showToast(card.published ? `Card "${card.title}" hidden.` : `Card "${card.title}" published!`);
        load();
      } else {
        alert('Failed to toggle card visibility.');
      }
    } catch {
      alert('Network error toggling card visibility.');
    }
  }

  async function confirmDeleteCard() {
    if (!deletingCard) return;
    setCardDeleting(true);
    try {
      const res = await adminFetch(`/api/admin/homepage-cards/${deletingCard.id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        showToast(`Card "${deletingCard.title}" deleted.`);
        setShowDeleteCardModal(false);
        setDeletingCard(null);
        load();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to delete card.');
      }
    } catch {
      alert('Network error deleting card.');
    } finally {
      setCardDeleting(false);
    }
  }

  async function reorderCard(cardId, direction) {
    try {
      const res = await adminFetch(`/api/admin/homepage-cards/reorder`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: cardId, direction }),
      });
      if (res.ok) {
        load();
      } else {
        const err = await res.json();
        alert(err.error || 'Failed to reorder card.');
      }
    } catch {
      alert('Network error while reordering cards.');
    }
  }

  // Filtered Users computation
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const query = userQuery.toLowerCase().trim();
      const matchQuery =
        !query ||
        u.name?.toLowerCase().includes(query) ||
        u.email?.toLowerCase().includes(query) ||
        u.id?.toLowerCase().includes(query);

      const isPro = u.subscriptionPlan === 'pro' || u.subscriptionPlan === 'plus';
      const matchPlan =
        userPlanFilter === 'all' ||
        (userPlanFilter === 'pro' && isPro) ||
        (userPlanFilter === 'free' && !isPro);

      const matchStatus =
        userStatusFilter === 'all' || u.status === userStatusFilter;

      return matchQuery && matchPlan && matchStatus;
    });
  }, [users, userQuery, userPlanFilter, userStatusFilter]);

  // Filtered Homepage Cards computation
  const filteredCards = useMemo(() => {
    return homepageCards.filter((c) => {
      const q = cardsQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        c.title?.toLowerCase().includes(q) ||
        c.subtitle?.toLowerCase().includes(q) ||
        c.category?.toLowerCase().includes(q) ||
        c.starterPrompt?.toLowerCase().includes(q) ||
        c.id?.toLowerCase().includes(q);

      const matchStatus =
        cardsStatusFilter === 'all' ||
        (cardsStatusFilter === 'published' && c.published !== false) ||
        (cardsStatusFilter === 'hidden' && c.published === false) ||
        (cardsStatusFilter === 'pro' && c.isPremium) ||
        (cardsStatusFilter === 'free' && !c.isPremium);

      const matchCategory =
        cardsCategoryFilter === 'all' ||
        c.category?.toLowerCase() === cardsCategoryFilter.toLowerCase();

      return matchQuery && matchStatus && matchCategory;
    });
  }, [homepageCards, cardsQuery, cardsStatusFilter, cardsCategoryFilter]);

  const menu = [
    ['Overview', LayoutDashboard],
    ['Homepage Cards', LayoutGrid],
    ['Users', Users],
    ['Subscriptions', CreditCard],
    ['Plans & Pricing', Sparkles],
    ['Rooms', Headphones],
    ['Reports', ShieldAlert],
    ['Audit Logs', History],
  ];
  const homeCards = homeContent.sections.flatMap((section) => section.topics);

  if (!adminToken) {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #0F172A 0%, #1E1B4B 100%)',
        padding: '20px',
      }}>
        <form
          onSubmit={handleAdminLogin}
          style={{
            width: '100%',
            maxWidth: '400px',
            background: '#FFFFFF',
            borderRadius: '20px',
            padding: '34px 30px',
            boxShadow: '0 24px 50px rgba(15, 23, 42, 0.35)',
          }}
        >
          <div style={{ textAlign: 'center', marginBottom: '24px' }}>
            <h1 style={{ margin: 0, fontSize: '28px', fontWeight: '900', color: '#0F172A', letterSpacing: '1px' }}>
              BY<span style={{ color: '#6366F1' }}>TALK</span>
            </h1>
            <p style={{ margin: '6px 0 0', fontSize: '12px', fontWeight: '700', letterSpacing: '1.8px', color: '#64748B' }}>
              ADMIN CONSOLE LOGIN
            </p>
          </div>

          {loginError && (
            <div className="error" style={{ marginBottom: '16px' }}>
              {loginError}
            </div>
          )}

          <div className="form-group">
            <label htmlFor="admin-username">Username</label>
            <input
              id="admin-username"
              type="text"
              value={loginUsername}
              onChange={(e) => setLoginUsername(e.target.value)}
              placeholder="Enter admin username"
              autoComplete="username"
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="admin-password">Password</label>
            <input
              id="admin-password"
              type="password"
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="Enter admin password"
              autoComplete="current-password"
              required
            />
          </div>

          <button
            type="submit"
            className="action"
            disabled={loginSubmitting}
            style={{ width: '100%', justifyContent: 'center', marginTop: '8px', padding: '12px 16px', fontSize: '14px' }}
          >
            <Lock size={16} />
            {loginSubmitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="shell">
      <aside>
        <h1>
          BY<span>TALK</span>
        </h1>
        <p>ADMIN CONSOLE</p>
        <nav>
          {menu.map(([label, Icon]) => (
            <button
              className={tab === label ? 'active' : ''}
              onClick={() => setTab(label)}
              key={label}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>
        <div className="foot" style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div>BYTALK · {adminUsername || 'Admin'}</div>
          <button
            type="button"
            onClick={() => handleAdminLogout('')}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              background: '#1E293B',
              color: '#CBD5E1',
              border: '1px solid #334155',
              borderRadius: '8px',
              padding: '8px 12px',
              fontSize: '12px',
              fontWeight: '600',
              cursor: 'pointer',
            }}
          >
            <LogOut size={14} /> Sign Out
          </button>
        </div>
      </aside>

      <main>
        <header>
          <div>
            <small>BYTALK Platform · Live Management System</small>
            <h2>{tab}</h2>
          </div>
          <button className="reload" onClick={load} disabled={loading}>
            <RefreshCw size={15} className={loading ? 'spin' : ''} />
            {loading ? 'Refreshing...' : 'Refresh'}
          </button>
        </header>

        {error && <div className="error">{error}</div>}
        {toastMsg && (
          <div style={{
            background: '#10B981', color: '#FFFFFF', padding: '10px 16px',
            borderRadius: '10px', marginBottom: '16px', fontWeight: '700',
            fontSize: '13px', display: 'flex', alignItems: 'center', gap: '8px'
          }}>
            <Check size={16} /> {toastMsg}
          </div>
        )}

        {/* 1. OVERVIEW TAB */}
        {tab === 'Overview' && (
          <>
            <section className="metrics">
              {[
                [Users, 'Registered Users', stats.users ?? 0],
                [Users, 'Online Learners', stats.activeUsers ?? 0],
                [Crown, '👑 PRO Subscribers', stats.proUsers ?? 0],
                [IndianRupee, 'Total Revenue (₹)', (stats.totalRevenue ?? 0).toLocaleString('en-IN')],
                [Sparkles, 'Subscription Plans', plans.length],
                [LayoutGrid, 'Homepage Cards', homepageCards.length],
                [Headphones, 'Audio Rooms', stats.rooms ?? 0],
                [Users, 'Messages Exchanged', stats.messages ?? 0],
                [ShieldAlert, 'Open Reports', stats.reports ?? 0],
              ].map(([Icon, label, val]) => (
                <article className="metric" key={label}>
                  <Icon size={20} />
                  <p>{label}</p>
                  <strong>{val}</strong>
                </article>
              ))}
            </section>

            <div className="panel">
              <h3>System Status & Operational Overview</h3>
              <p className="muted">
                Manage active BYTALK learners, live audio practice rooms, Razorpay subscription enrollments, dynamic pricing plans, safety moderation reports, and mobile homepage practice cards.
              </p>
              <p style={{ marginTop: '10px', fontSize: '13px' }}>
                <strong>Homepage Cards Engine:</strong> Any card created, reordered, modified, or hidden reflects immediately on learners' mobile app in real-time.
              </p>
            </div>
          </>
        )}

        {/* 2. HOMEPAGE CARDS TAB (NEW) */}
        {tab === 'Homepage Cards' && (
          <div className="panel">
            {/* Summary Metrics */}
            <section className="metrics" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', marginBottom: '20px' }}>
              <article className="metric" style={{ padding: '16px' }}>
                <LayoutGrid size={18} color="#6366F1" />
                <p>Total Cards</p>
                <strong style={{ fontSize: '24px' }}>{homepageCards.length}</strong>
              </article>
              <article className="metric" style={{ padding: '16px' }}>
                <Eye size={18} color="#10B981" />
                <p>Published in App</p>
                <strong style={{ fontSize: '24px', color: '#059669' }}>
                  {homepageCards.filter((c) => c.published !== false).length}
                </strong>
              </article>
              <article className="metric" style={{ padding: '16px' }}>
                <EyeOff size={18} color="#64748B" />
                <p>Hidden Cards</p>
                <strong style={{ fontSize: '24px', color: '#64748B' }}>
                  {homepageCards.filter((c) => c.published === false).length}
                </strong>
              </article>
              <article className="metric" style={{ padding: '16px' }}>
                <Crown size={18} color="#D97706" />
                <p>👑 PRO Only Cards</p>
                <strong style={{ fontSize: '24px', color: '#D97706' }}>
                  {homepageCards.filter((c) => c.isPremium).length}
                </strong>
              </article>
            </section>

            {/* Toolbar */}
            <div className="toolbar" style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flex: 1, minWidth: '280px' }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: '#94A3B8' }} />
                  <input
                    type="text"
                    value={cardsQuery}
                    onChange={(e) => setCardsQuery(e.target.value)}
                    placeholder="Search cards by title, category, prompt..."
                    style={{
                      width: '100%',
                      padding: '10px 14px 10px 36px',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      fontSize: '13px',
                      outline: 'none',
                    }}
                  />
                </div>

                <select
                  value={cardsCategoryFilter}
                  onChange={(e) => setCardsCategoryFilter(e.target.value)}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: '1px solid #CBD5E1',
                    fontSize: '13px',
                    backgroundColor: 'white',
                    outline: 'none',
                  }}
                >
                  <option value="all">All Categories</option>
                  <option value="General">General</option>
                  <option value="Vocabulary">Vocabulary</option>
                  <option value="Interview">Interview</option>
                </select>
              </div>

              {/* Status Filter Pills */}
              <div className="filter-pills">
                {[
                  ['all', 'All Cards'],
                  ['published', 'Published'],
                  ['hidden', 'Hidden'],
                  ['pro', '👑 PRO Only'],
                  ['free', 'Free'],
                ].map(([st, label]) => (
                  <button
                    key={st}
                    className={`filter-pill ${cardsStatusFilter === st ? 'active' : ''}`}
                    onClick={() => setCardsStatusFilter(st)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                className="action"
                style={{ backgroundColor: '#5843E8', whiteSpace: 'nowrap' }}
                onClick={openAddCardModal}
              >
                <PlusCircle size={16} /> Add Homepage Card
              </button>
            </div>

            {/* Cards Table */}
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: '80px', textAlign: 'center' }}>Order</th>
                    <th>Card Preview</th>
                    <th>Title & Subtitle</th>
                    <th>Category</th>
                    <th>Difficulty</th>
                    <th>Access</th>
                    <th>Visibility</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCards.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', padding: '40px', color: '#94A3B8' }}>
                        No homepage cards found matching your filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredCards.map((c, idx) => (
                      <tr key={c.id || c._id} style={{ opacity: c.published === false ? 0.65 : 1 }}>
                        {/* Order & Reorder Buttons */}
                        <td style={{ textAlign: 'center' }}>
                          <div className="order-btn-group">
                            <span style={{ fontWeight: '800', minWidth: '18px', textAlign: 'center', color: '#475569' }}>
                              {c.order ?? idx + 1}
                            </span>
                            <button
                              className="order-btn"
                              title="Move Up"
                              disabled={idx === 0}
                              onClick={() => reorderCard(c.id, 'up')}
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              className="order-btn"
                              title="Move Down"
                              disabled={idx === filteredCards.length - 1}
                              onClick={() => reorderCard(c.id, 'down')}
                            >
                              <ArrowDown size={13} />
                            </button>
                          </div>
                        </td>

                        {/* Visual Thumbnail */}
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <div
                              className="card-thumb-box"
                              style={{ backgroundColor: c.bgColor || '#F5F3FF', border: `1.5px solid ${c.color || '#8B5CF6'}` }}
                            >
                              {c.imageUrl ? (
                                <img
                                  src={c.imageUrl}
                                  alt={c.title}
                                  style={{ width: '100%', height: '100%', borderRadius: '10px', objectFit: 'cover' }}
                                />
                              ) : (
                                <span style={{ fontSize: '20px' }}>
                                  {c.icon === 'chatbubbles' ? '💬' :
                                   c.icon === 'sunny' ? '☀️' :
                                   c.icon === 'school' ? '🏫' :
                                   c.icon === 'balloon' ? '🎈' :
                                   c.icon === 'airplane' ? '✈️' :
                                   c.icon === 'musical-notes' ? '🎵' :
                                   c.icon === 'briefcase' ? '💼' :
                                   c.icon === 'rocket' ? '🚀' :
                                   c.icon === 'ribbon' ? '🎖️' : '✨'}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Title & Subtitle */}
                        <td>
                          <div>
                            <div style={{ fontWeight: '800', color: '#0F172A', fontSize: '14px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                              {c.title}
                              {c.isPremium && <span title="PRO Required">👑</span>}
                            </div>
                            {c.subtitle && (
                              <div style={{ color: '#64748B', fontSize: '12px', marginTop: '2px' }}>
                                {c.subtitle}
                              </div>
                            )}
                            {c.starterPrompt && (
                              <div style={{ color: '#94A3B8', fontSize: '11px', marginTop: '3px', fontStyle: 'italic', maxWidth: '320px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                "{c.starterPrompt}"
                              </div>
                            )}
                          </div>
                        </td>

                        {/* Category */}
                        <td>
                          <span
                            style={{
                              padding: '3px 8px',
                              borderRadius: '6px',
                              fontSize: '11.5px',
                              fontWeight: '700',
                              backgroundColor: c.category === 'Interview' ? '#EEF2FF' : c.category === 'Vocabulary' ? '#ECFDF5' : '#F5F3FF',
                              color: c.category === 'Interview' ? '#4F46E5' : c.category === 'Vocabulary' ? '#059669' : '#7C3AED',
                            }}
                          >
                            {c.category || 'General'}
                          </span>
                        </td>

                        {/* Difficulty & Bars */}
                        <td>
                          <div className="level-signal-badge">
                            <div className="signal-bars">
                              <span className={`signal-bar bar-1 ${(c.bars || 1) >= 1 ? 'active' : ''}`} />
                              <span className={`signal-bar bar-2 ${(c.bars || 1) >= 2 ? 'active' : ''}`} />
                              <span className={`signal-bar bar-3 ${(c.bars || 1) >= 3 ? 'active' : ''}`} />
                            </div>
                            <span>{c.level || 'Easy'}</span>
                          </div>
                        </td>

                        {/* Access / Lock Toggle */}
                        <td>
                          <button
                            onClick={() => toggleCardLocked(c)}
                            style={{
                              background: 'transparent',
                              border: 0,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              padding: 0,
                            }}
                            title="Click to toggle Lock (Require PRO) / Unlock (Free for All)"
                          >
                            {c.isLocked || c.isPremium ? (
                              <span className="badge-pro" style={{ fontSize: '11px', padding: '3px 8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <Lock size={12} /> Locked (PRO)
                              </span>
                            ) : (
                              <span className="badge-free" style={{ fontSize: '11px', padding: '3px 8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                <Unlock size={12} /> Unlocked
                              </span>
                            )}
                          </button>
                        </td>

                        {/* Visibility Toggle */}
                        <td>
                          <button
                            onClick={() => toggleCardPublished(c)}
                            style={{
                              background: 'transparent',
                              border: 0,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                            }}
                            title="Click to toggle published / hidden status"
                          >
                            {c.published !== false ? (
                              <span className="badge-published">
                                <ToggleRight size={15} color="#059669" /> Published
                              </span>
                            ) : (
                              <span className="badge-hidden">
                                <ToggleLeft size={15} color="#94A3B8" /> Hidden
                              </span>
                            )}
                          </button>
                        </td>

                        {/* Actions */}
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '6px' }}>
                            <button
                              className="order-btn"
                              title="Live App Preview"
                              onClick={() => {
                                setPreviewingCard(c);
                                setShowPreviewCardModal(true);
                              }}
                            >
                              <Eye size={14} color="#4F46E5" />
                            </button>
                            <button
                              className="order-btn"
                              title="Edit Card"
                              onClick={() => openEditCardModal(c)}
                            >
                              <Edit2 size={14} color="#0284C7" />
                            </button>
                            <button
                              className="order-btn"
                              title="Delete Card"
                              onClick={() => {
                                setDeletingCard(c);
                                setShowDeleteCardModal(true);
                              }}
                            >
                              <Trash2 size={14} color="#DC2626" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 3. USERS TAB */}
        {tab === 'Users' && (
          <div className="panel">
            <div className="toolbar" style={{ display: 'flex', gap: '12px', alignItems: 'center', justifyContent: 'space-between', marginBottom: '20px' }}>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flex: 1, minWidth: '300px' }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <Search size={16} style={{ position: 'absolute', left: '12px', top: '12px', color: '#94A3B8' }} />
                  <input
                    type="text"
                    value={userQuery}
                    onChange={(e) => setUserQuery(e.target.value)}
                    placeholder="Search users by name, email, or user ID..."
                    style={{
                      width: '100%',
                      padding: '10px 14px 10px 36px',
                      borderRadius: '10px',
                      border: '1px solid #CBD5E1',
                      fontSize: '13px',
                      outline: 'none',
                    }}
                  />
                </div>

                <select
                  value={userPlanFilter}
                  onChange={(e) => setUserPlanFilter(e.target.value)}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: '1px solid #CBD5E1',
                    fontSize: '13px',
                    backgroundColor: 'white',
                    outline: 'none',
                  }}
                >
                  <option value="all">All Plans</option>
                  <option value="pro">PRO Only</option>
                  <option value="free">Free Only</option>
                </select>

                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value)}
                  style={{
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: '1px solid #CBD5E1',
                    fontSize: '13px',
                    backgroundColor: 'white',
                    outline: 'none',
                  }}
                >
                  <option value="all">All Status</option>
                  <option value="active">Active</option>
                  <option value="suspended">Suspended</option>
                </select>
              </div>

              <button
                className="action"
                style={{ backgroundColor: '#D97706', whiteSpace: 'nowrap' }}
                onClick={() => {
                  setGrantUserId(users[0]?.id || '');
                  setShowGrantModal(true);
                }}
              >
                <Crown size={16} /> Grant PRO Access
              </button>
            </div>

            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Learner</th>
                    <th>Email</th>
                    <th>Plan</th>
                    <th>Subscription Expiry</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', padding: '30px', color: '#94A3B8' }}>
                        No users match the search filter.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isPro = u.subscriptionPlan === 'pro' || u.subscriptionPlan === 'plus';
                      return (
                        <tr key={u.id}>
                          <td>
                            <div style={{ fontWeight: '700', color: '#0F172A' }}>{u.name || 'Anonymous'}</div>
                            <small style={{ color: '#94A3B8' }}>ID: {u.id}</small>
                          </td>
                          <td>{u.email || '—'}</td>
                          <td>
                            {isPro ? (
                              <span className="badge-pro">
                                <Crown size={13} /> {u.subscriptionPlan?.toUpperCase()}
                              </span>
                            ) : (
                              <span className="badge-free">Free</span>
                            )}
                          </td>
                          <td>
                            {u.subscriptionExpiresAt ? (
                              <div>
                                <div>{new Date(u.subscriptionExpiresAt).toLocaleDateString()}</div>
                                <small style={{ color: '#94A3B8' }}>
                                  {new Date(u.subscriptionExpiresAt) < new Date() ? '⚠️ Expired' : 'Active'}
                                </small>
                              </div>
                            ) : (
                              <span style={{ color: '#94A3B8' }}>No Expiry</span>
                            )}
                          </td>
                          <td>
                            <span
                              style={{
                                padding: '4px 8px',
                                borderRadius: '6px',
                                fontSize: '11px',
                                fontWeight: '700',
                                backgroundColor: u.status === 'suspended' ? '#FEE2E2' : '#DCFCE7',
                                color: u.status === 'suspended' ? '#991B1B' : '#166534',
                              }}
                            >
                              {u.status === 'suspended' ? 'Suspended' : 'Active'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'inline-flex', gap: '8px' }}>
                              <button
                                className="action"
                                style={{
                                  backgroundColor: u.status === 'suspended' ? '#10B981' : '#EF4444',
                                  padding: '6px 10px',
                                  fontSize: '12px',
                                }}
                                onClick={() => toggleUserStatus(u.id, u.status)}
                              >
                                {u.status === 'suspended' ? <UserCheck size={14} /> : <UserX size={14} />}
                                {u.status === 'suspended' ? 'Activate' : 'Suspend'}
                              </button>

                              {isPro ? (
                                <button
                                  className="action"
                                  style={{ backgroundColor: '#64748B', padding: '6px 10px', fontSize: '12px' }}
                                  onClick={() => revokeProAccess(u.id)}
                                >
                                  Revoke PRO
                                </button>
                              ) : (
                                <button
                                  className="action"
                                  style={{ backgroundColor: '#D97706', padding: '6px 10px', fontSize: '12px' }}
                                  onClick={() => {
                                    setGrantUserId(u.id);
                                    setShowGrantModal(true);
                                  }}
                                >
                                  <Crown size={14} /> Grant PRO
                                </button>
                              )}

                              <button
                                className="action"
                                style={{ backgroundColor: '#991B1B', padding: '6px 10px', fontSize: '12px' }}
                                title="Delete user permanently"
                                onClick={() => {
                                  setDeletingUser(u);
                                  setShowDeleteUserModal(true);
                                }}
                              >
                                <Trash2 size={14} /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. SUBSCRIPTIONS TAB */}
        {tab === 'Subscriptions' && (
          <div className="panel">
            <div className="toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h3>Razorpay Payment & Subscription Logs</h3>
                <p className="muted">Live verified payments, webhooks and subscription purchase history.</p>
              </div>
              <button
                className="action"
                style={{ backgroundColor: '#D97706' }}
                onClick={() => {
                  setGrantUserId(users[0]?.id || '');
                  setShowGrantModal(true);
                }}
              >
                <Crown size={16} /> Grant PRO Access
              </button>
            </div>

            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>User</th>
                    <th>Plan</th>
                    <th>Amount</th>
                    <th>Provider / Payment ID</th>
                    <th>Event Date</th>
                    <th>Subscription Expiry</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {subscriptions.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '40px', color: '#94A3B8' }}>
                        No subscription payment events recorded yet.
                      </td>
                    </tr>
                  ) : (
                    subscriptions.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <div style={{ fontWeight: '700' }}>{s.userName || s.userId}</div>
                          <small style={{ color: '#94A3B8' }}>{s.userEmail || s.userId}</small>
                        </td>
                        <td>
                          <span className="badge-pro" style={{ fontSize: '11px' }}>
                            <Crown size={11} /> {(s.planId || 'PRO').toUpperCase()}
                          </span>
                        </td>
                        <td style={{ fontWeight: '700', color: '#059669' }}>
                          ₹{Number(s.amount || 0).toLocaleString('en-IN')}
                        </td>
                        <td>
                          <div style={{ fontFamily: 'monospace', fontSize: '11px', color: '#475569' }}>
                            {s.providerEventId || s.purchaseId || '—'}
                          </div>
                          <small style={{ color: '#94A3B8' }}>{s.provider || 'razorpay'}</small>
                        </td>
                        <td>
                          {(s.createdAt || s.startedAt)
                            ? new Date(s.createdAt || s.startedAt).toLocaleString()
                            : '—'}
                        </td>
                        <td>
                          {s.expiresAt ? new Date(s.expiresAt).toLocaleDateString() : '—'}
                        </td>
                        <td>
                          <span style={{
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '11px',
                            fontWeight: '700',
                            backgroundColor: s.status === 'failed'
                              ? '#FEE2E2'
                              : s.status === 'expired'
                                ? '#FEF3C7'
                                : s.status === 'pending'
                                  ? '#E0E7FF'
                                  : '#ECFDF5',
                            color: s.status === 'failed'
                              ? '#DC2626'
                              : s.status === 'expired'
                                ? '#D97706'
                                : s.status === 'pending'
                                  ? '#4F46E5'
                                  : '#059669',
                          }}>
                            {s.status || 'Active'}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5. PLANS & PRICING TAB */}
        {tab === 'Plans & Pricing' && (
          <div className="panel">
            <div className="toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <div>
                <h3>Subscription Plans & Pricing Management</h3>
                <p className="muted">Configure dynamic pricing tiers and festive discounts shown on learners' mobile app.</p>
              </div>
              <button
                className="action"
                style={{ backgroundColor: '#5843E8' }}
                onClick={openAddPlanModal}
              >
                <PlusCircle size={16} /> Add Subscription Plan
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: '20px' }}>
              {plans.map((p) => (
                <div key={p.id} className="homepage-admin-card" style={{ border: p.badge ? '2px solid #6366F1' : '1.5px solid #E2E8F0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                    <div>
                      <h4 style={{ margin: 0, fontSize: '18px', color: '#0F172A' }}>{p.name || p.duration}</h4>
                      <small style={{ color: '#94A3B8' }}>ID: {p.id} · {p.durationDays} Days</small>
                    </div>
                    {p.badge && (
                      <span style={{ backgroundColor: p.badgeBg, color: p.badgeColor, padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '800' }}>
                        {p.badge}
                      </span>
                    )}
                  </div>

                  <div className="plan-price-row">
                    {p.originalPrice > p.price && (
                      <span className="plan-price-strike">₹{p.originalPrice}</span>
                    )}
                    <span className="plan-price-main">₹{p.price}</span>
                    <span className="plan-price-unit">{p.unitText || `/${p.duration}`}</span>
                  </div>

                  {p.savings && (
                    <div>
                      <span className="plan-savings-pill">{p.savings}</span>
                    </div>
                  )}

                  <ul className="plan-features-list">
                    {(p.features || []).map((f, i) => (
                      <li key={i}>
                        <Check size={14} color="#10B981" /> {f}
                      </li>
                    ))}
                  </ul>

                  <div className="plan-card-actions">
                    <button
                      className="order-btn"
                      style={{ flex: 1, height: '34px', gap: '6px' }}
                      onClick={() => togglePlanActive(p)}
                    >
                      {p.active !== false ? (
                        <span style={{ color: '#059669', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: '700' }}>
                          <ToggleRight size={16} /> Active
                        </span>
                      ) : (
                        <span style={{ color: '#94A3B8', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '12px', fontWeight: '700' }}>
                          <ToggleLeft size={16} /> Inactive
                        </span>
                      )}
                    </button>
                    <button
                      className="order-btn"
                      style={{ width: '34px', height: '34px' }}
                      title="Edit Plan"
                      onClick={() => openEditPlanModal(p)}
                    >
                      <Edit2 size={15} color="#0284C7" />
                    </button>
                    <button
                      className="order-btn"
                      style={{ width: '34px', height: '34px' }}
                      title="Delete Plan"
                      onClick={() => deletePlan(p.id, p.name || p.duration)}
                    >
                      <Trash2 size={15} color="#DC2626" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 6. ROOMS TAB */}
        {tab === 'Rooms' && (
          <div className="panel">
            <h3>Audio Practice Rooms</h3>
            <p className="muted">Live multi-user audio conversation rooms for learners worldwide.</p>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Room Name</th>
                    <th>Topic</th>
                    <th>Level</th>
                    <th>Participants</th>
                    <th>Created</th>
                  </tr>
                </thead>
                <tbody>
                  {rooms.length === 0 ? (
                    <tr>
                      <td colSpan={5} style={{ textAlign: 'center', padding: '30px', color: '#94A3B8' }}>
                        No audio practice rooms currently open.
                      </td>
                    </tr>
                  ) : (
                    rooms.map((r) => (
                      <tr key={r.id}>
                        <td style={{ fontWeight: '700' }}>{r.name || r.id}</td>
                        <td>{r.topic || 'General Practice'}</td>
                        <td>{r.level || 'All Levels'}</td>
                        <td>{r.participants?.length || 0} learners</td>
                        <td>{new Date(r.createdAt || Date.now()).toLocaleTimeString()}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 7. REPORTS TAB */}
        {tab === 'Reports' && (
          <div className="panel">
            <h3>User Reports & Safety Moderation</h3>
            <p className="muted">Review incidents reported during 1-to-1 audio and video calls.</p>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Reported User</th>
                    <th>Reporter</th>
                    <th>Reason</th>
                    <th>Details</th>
                    <th>Timestamp</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: '30px', color: '#94A3B8' }}>
                        Zero open safety reports. Community is healthy!
                      </td>
                    </tr>
                  ) : (
                    reports.map((rep) => (
                      <tr key={rep.id}>
                        <td style={{ fontWeight: '700' }}>{rep.targetName || rep.targetId}</td>
                        <td>{rep.reporterName || rep.reporterId}</td>
                        <td style={{ color: '#DC2626', fontWeight: '700' }}>{rep.reason}</td>
                        <td>{rep.details || '—'}</td>
                        <td>{new Date(rep.createdAt).toLocaleString()}</td>
                        <td>
                          <span style={{
                            padding: '3px 8px', borderRadius: '6px', fontSize: '11px', fontWeight: '700',
                            backgroundColor: rep.status === 'resolved' ? '#ECFDF5' : '#FEF3C7',
                            color: rep.status === 'resolved' ? '#059669' : '#D97706',
                          }}>
                            {rep.status || 'pending'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {rep.status !== 'resolved' && (
                            <button
                              className="action"
                              style={{ padding: '6px 12px', fontSize: '12px', backgroundColor: '#10B981' }}
                              onClick={() => resolveReport(rep.id, 'resolved', 'Reviewed by admin')}
                            >
                              Resolve
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 8. AUDIT LOGS TAB */}
        {tab === 'Audit Logs' && (
          <div className="panel">
            <h3>Security & Operational Audit Log</h3>
            <p className="muted">Permanent log of all administrative actions, plan modifications, and payment verification events.</p>
            <div className="tablewrap">
              <table>
                <thead>
                  <tr>
                    <th>Timestamp</th>
                    <th>Actor</th>
                    <th>Event Type</th>
                    <th>Target / Details</th>
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={4} style={{ textAlign: 'center', padding: '30px', color: '#94A3B8' }}>
                        No audit events recorded yet.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td style={{ fontSize: '12px', color: '#64748B' }}>
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td style={{ fontWeight: '700' }}>{log.actor || 'System'}</td>
                        <td>
                          <span style={{
                            fontSize: '11px', fontWeight: '700', padding: '2px 8px', borderRadius: '6px',
                            backgroundColor: log.eventType?.includes('DELETE') || log.eventType?.includes('SUSPEND') ? '#FEE2E2' : '#F1F5F9',
                            color: log.eventType?.includes('DELETE') || log.eventType?.includes('SUSPEND') ? '#DC2626' : '#475569',
                          }}>
                            {log.eventType}
                          </span>
                        </td>
                        <td>{log.target}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ================= MODALS ================= */}

        {/* 1. ADD / EDIT HOMEPAGE CARD MODAL (SPLIT VIEW WITH LIVE MOBILE PREVIEW) */}
        {showCardModal && (
          <div className="modal-backdrop">
            <div className="modal-box" style={{ maxWidth: '840px', maxHeight: '92vh', overflowY: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px' }}>
                <h3 style={{ margin: 0, fontSize: '20px', color: '#0F172A' }}>
                  {editingCard ? '✏️ Edit Homepage Card' : '➕ Add New Homepage Card'}
                </h3>
                <button
                  onClick={() => setShowCardModal(false)}
                  style={{ background: 'transparent', border: 0, fontSize: '20px', cursor: 'pointer', color: '#64748B' }}
                >
                  ✕
                </button>
              </div>

              <div className="modal-split-container">
                {/* Form Controls (Left Column) */}
                <div className="modal-split-form">
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div className="form-group">
                      <label>Card Identifier (ID)</label>
                      <input
                        type="text"
                        value={cardForm.id}
                        disabled={!!editingCard}
                        onChange={(e) => setCardForm({ ...cardForm, id: e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_') })}
                        placeholder="e.g. food_cooking, travel_prep"
                      />
                      <small style={{ color: '#94A3B8', fontSize: '11px' }}>
                        {editingCard ? 'Unique identifier cannot be modified.' : 'Unique identifier for backend matching.'}
                      </small>
                    </div>

                    <div className="form-group">
                      <label>Category *</label>
                      <select
                        value={cardForm.category}
                        onChange={(e) => setCardForm({ ...cardForm, category: e.target.value })}
                      >
                        <option value="General">General</option>
                        <option value="Vocabulary">Vocabulary</option>
                        <option value="Interview">Interview</option>
                        <option value="Custom">Custom / Other</option>
                      </select>
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Card Title *</label>
                    <input
                      type="text"
                      value={cardForm.title}
                      onChange={(e) => setCardForm({ ...cardForm, title: e.target.value })}
                      placeholder="e.g. Talk about your favorite foods"
                      style={{ fontWeight: '700' }}
                    />
                  </div>

                  <div className="form-group">
                    <label>Subtitle / Description</label>
                    <input
                      type="text"
                      value={cardForm.subtitle}
                      onChange={(e) => setCardForm({ ...cardForm, subtitle: e.target.value })}
                      placeholder="e.g. Discuss cooking, cuisines and dining out"
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                    <div className="form-group">
                      <label>Difficulty Level</label>
                      <select
                        value={cardForm.level}
                        onChange={(e) => setCardForm({ ...cardForm, level: e.target.value })}
                      >
                        <option value="Easy">Easy</option>
                        <option value="Medium">Medium</option>
                        <option value="Hard">Hard</option>
                        <option value="All Levels">All Levels</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Signal Bars (1-3)</label>
                      <select
                        value={cardForm.bars}
                        onChange={(e) => setCardForm({ ...cardForm, bars: Number(e.target.value) })}
                      >
                        <option value={1}>1 Bar (Beginner)</option>
                        <option value={2}>2 Bars (Intermediate)</option>
                        <option value={3}>3 Bars (Advanced)</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Display Order</label>
                      <input
                        type="number"
                        value={cardForm.order}
                        onChange={(e) => setCardForm({ ...cardForm, order: Number(e.target.value) })}
                      />
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div className="form-group">
                      <label>Graphic Preset</label>
                      <select
                        value={cardForm.graphic}
                        onChange={(e) => setCardForm({ ...cardForm, graphic: e.target.value })}
                      >
                        {PRESET_GRAPHICS.map((g) => (
                          <option key={g.id} value={g.id}>{g.label}</option>
                        ))}
                      </select>
                    </div>

                    <div className="form-group">
                      <label>Icon Preset (Fallback)</label>
                      <select
                        value={cardForm.icon}
                        onChange={(e) => setCardForm({ ...cardForm, icon: e.target.value })}
                      >
                        {PRESET_ICONS.map((ic) => (
                          <option key={ic} value={ic}>{ic}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="form-group">
                    <label>Custom Image URL (Optional)</label>
                    <input
                      type="url"
                      value={cardForm.imageUrl}
                      onChange={(e) => setCardForm({ ...cardForm, imageUrl: e.target.value })}
                      placeholder="https://example.com/illustration.png"
                    />
                    <small style={{ color: '#94A3B8', fontSize: '11px' }}>
                      Overrides preset vector illustration with custom artwork.
                    </small>
                  </div>

                  <div className="form-group">
                    <label>Color Theme Palette</label>
                    <div className="color-swatch-list">
                      {PRESET_COLORS.map((c) => (
                        <div
                          key={c.label}
                          className={`color-swatch ${cardForm.color === c.color ? 'selected' : ''}`}
                          style={{ backgroundColor: c.color }}
                          title={c.label}
                          onClick={() => setCardForm({ ...cardForm, color: c.color, bgColor: c.bgColor })}
                        />
                      ))}
                    </div>
                  </div>

                  <div className="form-group">
                    <label>ARYA AI Starter Prompt</label>
                    <textarea
                      rows={2}
                      value={cardForm.starterPrompt}
                      onChange={(e) => setCardForm({ ...cardForm, starterPrompt: e.target.value })}
                      placeholder="Prompt sent to ARYA AI when learner practices this topic."
                      style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid #CBD5E1', fontSize: '13px' }}
                    />
                  </div>

                  {/* Toggles */}
                  <div style={{ display: 'flex', gap: '20px', marginTop: '10px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={Boolean(cardForm.isLocked ?? cardForm.isPremium)}
                        onChange={(e) => setCardForm({ ...cardForm, isLocked: e.target.checked, isPremium: e.target.checked })}
                        style={{ width: '18px', height: '18px' }}
                      />
                      <span>🔒 Lock Card (Requires PRO to Open)</span>
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', margin: 0 }}>
                      <input
                        type="checkbox"
                        checked={cardForm.published}
                        onChange={(e) => setCardForm({ ...cardForm, published: e.target.checked })}
                        style={{ width: '18px', height: '18px' }}
                      />
                      <span>Published in Mobile App</span>
                    </label>
                  </div>
                </div>

                {/* Live Mobile Card Preview (Right Column) */}
                <div className="modal-split-preview">
                  <small style={{ fontWeight: '800', color: '#6366F1', marginBottom: '12px', letterSpacing: '0.5px' }}>
                    📱 LIVE MOBILE CARD PREVIEW
                  </small>

                  <div className="phone-mockup-frame">
                    {/* Crown Badge */}
                    {cardForm.isPremium && (
                      <div className="phone-mockup-crown">👑</div>
                    )}

                    {/* Level Signal Bars */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                      <div className="signal-bars">
                        <span className={`signal-bar bar-1 ${cardForm.bars >= 1 ? 'active' : ''}`} style={{ background: cardForm.bars >= 1 ? cardForm.color : '#CBD5E1' }} />
                        <span className={`signal-bar bar-2 ${cardForm.bars >= 2 ? 'active' : ''}`} style={{ background: cardForm.bars >= 2 ? cardForm.color : '#CBD5E1' }} />
                        <span className={`signal-bar bar-3 ${cardForm.bars >= 3 ? 'active' : ''}`} style={{ background: cardForm.bars >= 3 ? cardForm.color : '#CBD5E1' }} />
                      </div>
                      <span style={{ fontSize: '11px', fontWeight: '800', color: '#475569' }}>
                        {cardForm.level}
                      </span>
                    </div>

                    {/* Graphic Area */}
                    <div className="phone-card-graphic-area" style={{ backgroundColor: cardForm.bgColor }}>
                      {cardForm.imageUrl ? (
                        <img src={cardForm.imageUrl} alt="preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        <div style={{ fontSize: '36px' }}>
                          {cardForm.icon === 'chatbubbles' ? '💬' :
                           cardForm.icon === 'sunny' ? '☀️' :
                           cardForm.icon === 'school' ? '🏫' :
                           cardForm.icon === 'balloon' ? '🎈' :
                           cardForm.icon === 'airplane' ? '✈️' :
                           cardForm.icon === 'musical-notes' ? '🎵' :
                           cardForm.icon === 'briefcase' ? '💼' :
                           cardForm.icon === 'rocket' ? '🚀' :
                           cardForm.icon === 'ribbon' ? '🎖️' : '✨'}
                        </div>
                      )}
                    </div>

                    {/* Title */}
                    <div style={{ fontWeight: '800', fontSize: '13.5px', color: '#0F172A', minHeight: '38px', lineHeight: '1.25' }}>
                      {cardForm.title || 'Card Title'}
                    </div>

                    {cardForm.subtitle && (
                      <div style={{ color: '#64748B', fontSize: '11px', marginTop: '2px', lineHeight: '1.2' }}>
                        {cardForm.subtitle}
                      </div>
                    )}
                  </div>

                  <p style={{ fontSize: '11.5px', color: '#94A3B8', marginTop: '14px', textAlign: 'center' }}>
                    Learners will see this exact card in the <strong>{cardForm.category}</strong> tab on the homepage.
                  </p>
                </div>
              </div>

              {/* Modal Actions */}
              <div className="modal-actions" style={{ marginTop: '24px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="action"
                  style={{ backgroundColor: '#64748B' }}
                  onClick={() => setShowCardModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="action"
                  style={{ backgroundColor: '#5843E8' }}
                  disabled={cardSubmitting || !cardForm.title.trim()}
                  onClick={saveHomepageCard}
                >
                  {cardSubmitting ? 'Saving...' : editingCard ? 'Update Homepage Card' : 'Create Homepage Card'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 2. DELETE CARD CONFIRMATION MODAL */}
        {showDeleteCardModal && deletingCard && (
          <div className="modal-backdrop">
            <div className="modal-box" style={{ maxWidth: '440px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: '#DC2626', marginBottom: '14px' }}>
                <AlertTriangle size={24} />
                <h4 style={{ margin: 0, fontSize: '18px' }}>Delete Homepage Card?</h4>
              </div>
              <p style={{ color: '#475569', fontSize: '14px', lineHeight: '1.5' }}>
                Are you sure you want to permanently delete <strong>"{deletingCard.title}"</strong> ({deletingCard.id})?
                This card will be removed immediately from learners' home screens.
              </p>
              <div className="modal-actions" style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="action"
                  style={{ backgroundColor: '#64748B' }}
                  onClick={() => setShowDeleteCardModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="action"
                  style={{ backgroundColor: '#DC2626' }}
                  disabled={cardDeleting}
                  onClick={confirmDeleteCard}
                >
                  {cardDeleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 2B. DELETE USER CONFIRMATION MODAL */}
        {showDeleteUserModal && deletingUser && (
          <div className="modal-backdrop">
            <div className="modal-box" style={{ maxWidth: '440px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', color: '#DC2626', marginBottom: '14px' }}>
                <AlertTriangle size={24} />
                <h4 style={{ margin: 0, fontSize: '18px' }}>Delete User Permanently?</h4>
              </div>
              <p style={{ color: '#475569', fontSize: '14px', lineHeight: '1.5' }}>
                Are you sure you want to permanently delete <strong>{deletingUser.name || 'this user'}</strong> ({deletingUser.email || deletingUser.id})?
                This removes their account, friendships, messages, and call history.
              </p>
              <div className="modal-actions" style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="action"
                  style={{ backgroundColor: '#64748B' }}
                  onClick={() => {
                    setShowDeleteUserModal(false);
                    setDeletingUser(null);
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="action"
                  style={{ backgroundColor: '#DC2626' }}
                  disabled={userDeleting}
                  onClick={confirmDeleteUser}
                >
                  {userDeleting ? 'Deleting...' : 'Delete User'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3. LIVE PREVIEW MODAL */}
        {showPreviewCardModal && previewingCard && (
          <div className="modal-backdrop">
            <div className="modal-box" style={{ maxWidth: '380px', textAlign: 'center' }}>
              <h4 style={{ margin: '0 0 16px', color: '#0F172A' }}>📱 Practice Topic Preview</h4>

              <div style={{ background: previewingCard.bgColor || '#F5F3FF', borderRadius: '16px', padding: '24px', marginBottom: '18px', border: `1.5px solid ${previewingCard.color || '#8B5CF6'}` }}>
                <div style={{ fontSize: '48px', marginBottom: '8px' }}>
                  {previewingCard.icon === 'chatbubbles' ? '💬' :
                   previewingCard.icon === 'sunny' ? '☀️' :
                   previewingCard.icon === 'school' ? '🏫' :
                   previewingCard.icon === 'balloon' ? '🎈' :
                   previewingCard.icon === 'airplane' ? '✈️' :
                   previewingCard.icon === 'musical-notes' ? '🎵' :
                   previewingCard.icon === 'briefcase' ? '💼' :
                   previewingCard.icon === 'rocket' ? '🚀' :
                   previewingCard.icon === 'ribbon' ? '🎖️' : '✨'}
                </div>
                <h3 style={{ margin: '0 0 6px', color: '#0F172A', fontSize: '18px' }}>{previewingCard.title}</h3>
                <p style={{ margin: 0, color: '#64748B', fontSize: '13px' }}>{previewingCard.subtitle}</p>
                {previewingCard.isPremium && (
                  <div style={{ marginTop: '10px' }}>
                    <span className="badge-pro">👑 PRO Subscription Required</span>
                  </div>
                )}
              </div>

              <div style={{ textAlign: 'left', background: '#F8FAFC', padding: '14px', borderRadius: '12px', marginBottom: '16px', border: '1px solid #E2E8F0' }}>
                <small style={{ color: '#94A3B8', fontWeight: '800' }}>AI STARTER PROMPT:</small>
                <div style={{ fontSize: '13px', color: '#334155', marginTop: '4px', fontStyle: 'italic' }}>
                  "{previewingCard.starterPrompt || 'No starter prompt defined.'}"
                </div>
              </div>

              <button
                className="action"
                style={{ width: '100%', backgroundColor: '#5843E8' }}
                onClick={() => setShowPreviewCardModal(false)}
              >
                Close Preview
              </button>
            </div>
          </div>
        )}

        {/* 4. MANUAL GRANT PRO MODAL */}
        {showGrantModal && (
          <div className="modal-backdrop">
            <div className="modal-box">
              <h4>👑 Manual PRO Subscription Grant</h4>

              <div className="form-group">
                <label>Select Learner</label>
                <select
                  value={grantUserId}
                  onChange={(e) => setGrantUserId(e.target.value)}
                >
                  <option value="">-- Choose User --</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} ({u.email || u.id})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Select Subscription Plan Duration</label>
                <select
                  value={grantPlanId}
                  onChange={(e) => {
                    const selId = e.target.value;
                    setGrantPlanId(selId);
                    const foundPlan = plans.find((p) => p.id === selId);
                    if (foundPlan) {
                      setGrantDuration(String(foundPlan.durationDays || 90));
                      setGrantAmount(String(foundPlan.price || 0));
                    }
                  }}
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name || p.duration} ({p.durationDays} Days - ₹{p.price})
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label>Duration in Days</label>
                <input
                  type="number"
                  value={grantDuration}
                  onChange={(e) => setGrantDuration(e.target.value)}
                  placeholder="90"
                />
              </div>

              <div className="form-group">
                <label>Recorded Payment Amount (₹)</label>
                <input
                  type="number"
                  value={grantAmount}
                  onChange={(e) => setGrantAmount(e.target.value)}
                  placeholder="524.3"
                />
              </div>

              <div className="modal-actions">
                <button
                  type="button"
                  className="action"
                  style={{ backgroundColor: '#64748B' }}
                  onClick={() => setShowGrantModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="action"
                  style={{ backgroundColor: '#4F46E5' }}
                  disabled={!grantUserId || grantSubmitting}
                  onClick={async () => {
                    setGrantSubmitting(true);
                    await grantProAccess(grantUserId, grantDuration, grantAmount, grantPlanId);
                    setGrantSubmitting(false);
                  }}
                >
                  {grantSubmitting ? 'Granting...' : 'Grant PRO Access'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 5. ADD / EDIT PLAN MODAL */}
        {showPlanModal && (
          <div className="modal-backdrop">
            <div className="modal-box" style={{ maxWidth: '580px', maxHeight: '90vh', overflowY: 'auto' }}>
              <h4>{editingPlan ? '✏️ Edit Subscription Plan' : '➕ Add New Subscription Plan'}</h4>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label>Plan ID (Unique Key)</label>
                  <input
                    type="text"
                    value={planForm.id}
                    disabled={!!editingPlan}
                    onChange={(e) => setPlanForm({ ...planForm, id: e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '') })}
                    placeholder="e.g. 6months, 1year, vip"
                  />
                  <small style={{ color: '#94A3B8', fontSize: '11px' }}>
                    {editingPlan ? 'Unique identifier cannot be modified.' : 'Letters, numbers and hyphens only.'}
                  </small>
                </div>

                <div className="form-group">
                  <label>Plan Display Name *</label>
                  <input
                    type="text"
                    value={planForm.name}
                    onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                    placeholder="e.g. 6 Months Semi-Annual"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label>Duration Text *</label>
                  <input
                    type="text"
                    value={planForm.duration}
                    onChange={(e) => setPlanForm({ ...planForm, duration: e.target.value })}
                    placeholder="e.g. 6 Months"
                  />
                </div>

                <div className="form-group">
                  <label>Validity (Days) *</label>
                  <input
                    type="number"
                    value={planForm.durationDays}
                    onChange={(e) => setPlanForm({ ...planForm, durationDays: e.target.value })}
                    placeholder="180"
                  />
                </div>

                <div className="form-group">
                  <label>Display Order</label>
                  <input
                    type="number"
                    value={planForm.order}
                    onChange={(e) => setPlanForm({ ...planForm, order: e.target.value })}
                    placeholder="1"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label>Price (₹) *</label>
                  <input
                    type="number"
                    value={planForm.price}
                    onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                    placeholder="999"
                  />
                </div>

                <div className="form-group">
                  <label>Original Price (₹)</label>
                  <input
                    type="number"
                    value={planForm.originalPrice}
                    onChange={(e) => setPlanForm({ ...planForm, originalPrice: e.target.value })}
                    placeholder="2499"
                  />
                </div>

                <div className="form-group">
                  <label>Custom Savings Tag</label>
                  <input
                    type="text"
                    value={planForm.savings}
                    onChange={(e) => setPlanForm({ ...planForm, savings: e.target.value })}
                    placeholder="Save 60%"
                  />
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '12px' }}>
                <div className="form-group">
                  <label>Highlight Badge</label>
                  <input
                    type="text"
                    value={planForm.badge}
                    onChange={(e) => setPlanForm({ ...planForm, badge: e.target.value })}
                    placeholder="Most Popular"
                  />
                </div>

                <div className="form-group">
                  <label>Badge Color</label>
                  <input
                    type="color"
                    value={planForm.badgeColor}
                    onChange={(e) => setPlanForm({ ...planForm, badgeColor: e.target.value })}
                    style={{ height: '38px', padding: '2px' }}
                  />
                </div>

                <div className="form-group">
                  <label>Badge Background</label>
                  <input
                    type="color"
                    value={planForm.badgeBg}
                    onChange={(e) => setPlanForm({ ...planForm, badgeBg: e.target.value })}
                    style={{ height: '38px', padding: '2px' }}
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Plan Features (One per line)</label>
                <textarea
                  rows={4}
                  value={planForm.featuresText}
                  onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })}
                  style={{
                    width: '100%',
                    border: '1px solid #CBD5E1',
                    borderRadius: '8px',
                    padding: '8px 12px',
                    fontSize: '12.5px',
                    outline: 'none',
                    resize: 'vertical',
                  }}
                  placeholder="Unlimited AI practice conversations&#10;HD 1-on-1 Video Calling&#10;Interview Prep Topics"
                />
              </div>

              <div className="form-group" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <input
                  type="checkbox"
                  id="planActiveCheck"
                  checked={planForm.active}
                  onChange={(e) => setPlanForm({ ...planForm, active: e.target.checked })}
                  style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                />
                <label htmlFor="planActiveCheck" style={{ margin: 0, cursor: 'pointer' }}>
                  Active & Visible for Learners (Enable for purchase)
                </label>
              </div>

              <div className="modal-actions" style={{ marginTop: '18px' }}>
                <button
                  type="button"
                  className="action"
                  style={{ backgroundColor: '#64748B' }}
                  onClick={() => setShowPlanModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="action"
                  style={{ backgroundColor: '#4F46E5' }}
                  disabled={planSubmitting || !planForm.name || !planForm.price}
                  onClick={savePlan}
                >
                  {planSubmitting ? 'Saving...' : editingPlan ? 'Update Plan' : 'Create Plan'}
                </button>
              </div>
            </div>
          </div>
        )}

        {showHomeCardModal && (
          <div
            className="modal-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setShowHomeCardModal(false);
            }}
          >
            <form className="modal-box home-card-modal" onSubmit={saveHomeCard} role="dialog" aria-modal="true" aria-labelledby="home-card-modal-title">
              <div className="home-card-modal-heading">
                <div>
                  <small>HOME PAGE</small>
                  <h4 id="home-card-modal-title">{editingHomeTopicId ? 'Edit card' : 'Add a new card'}</h4>
                </div>
                <button type="button" className="home-card-close" onClick={() => setShowHomeCardModal(false)} aria-label="Close form">
                  ×
                </button>
              </div>

              <div className="home-card-form-grid">
                <label className="home-card-form-field">
                  Card title
                  <input
                    className="home-content-input"
                    maxLength={80}
                    required
                    autoFocus
                    value={homeCardForm.title}
                    onChange={(event) => setHomeCardForm({ ...homeCardForm, title: event.target.value })}
                    placeholder="e.g. Talk about your favorite food"
                  />
                </label>
                <label className="home-card-form-field">
                  Category
                  <input
                    className="home-content-input"
                    maxLength={60}
                    required
                    value={homeCardForm.category}
                    onChange={(event) => setHomeCardForm({ ...homeCardForm, category: event.target.value })}
                    placeholder="e.g. General"
                  />
                </label>
                <label className="home-card-form-field">
                  Difficulty level
                  <select
                    className="home-content-input"
                    value={homeCardForm.level}
                    onChange={(event) => setHomeCardForm({ ...homeCardForm, level: event.target.value })}
                  >
                    <option>Easy</option>
                    <option>Medium</option>
                    <option>Hard</option>
                  </select>
                </label>
                <label className="home-card-form-field">
                  Card illustration
                  <select
                    className="home-content-input"
                    value={homeCardForm.graphic}
                    onChange={(event) => setHomeCardForm({ ...homeCardForm, graphic: event.target.value })}
                  >
                    <option value="">Use icon</option>
                    <option value="people_chatting">People chatting</option>
                    <option value="person_walking">Person walking</option>
                    <option value="classroom_board">Classroom board</option>
                    <option value="child_balloon">Childhood memory</option>
                    <option value="travel_world">Travel</option>
                    <option value="headphones_music">Music</option>
                    <option value="interview_handshake">Interview</option>
                    <option value="job_interview">Job interview</option>
                    <option value="strengths_weaknesses">Strengths and weaknesses</option>
                    <option value="career_aspirations">Career aspirations</option>
                  </select>
                </label>
                <div className="home-card-form-field is-wide">
                  <label htmlFor="home-card-image">Card image (optional)</label>
                  <input
                    id="home-card-image"
                    className="home-content-input"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={chooseHomeCardImage}
                  />
                  <small>PNG, JPEG, or WebP; maximum 5 MB. This image replaces the illustration on this card only.</small>
                  {(homeCardForm.imageData || homeCardForm.imageUrl) && (
                    <div className="home-card-image-preview-row">
                      <img
                        className="home-card-image-preview"
                        src={homeCardForm.imageData || `${activeAdminApiBase}${homeCardForm.imageUrl}`}
                        alt="Home card preview"
                      />
                      <button
                        type="button"
                        className="home-card-cancel"
                        onClick={() => setHomeCardForm((current) => ({ ...current, imageUrl: '', imageData: '' }))}
                      >
                        Remove image
                      </button>
                    </div>
                  )}
                </div>
                <label className="home-card-form-field">
                  Icon name
                  <input
                    className="home-content-input"
                    maxLength={40}
                    value={homeCardForm.icon}
                    onChange={(event) => setHomeCardForm({ ...homeCardForm, icon: event.target.value })}
                    placeholder="chatbubbles"
                  />
                </label>
                <label className="home-card-form-field home-card-color-field">
                  Card color
                  <input
                    type="color"
                    value={homeCardForm.color}
                    onChange={(event) => setHomeCardForm({ ...homeCardForm, color: event.target.value })}
                  />
                </label>
                <label className="home-card-form-field home-card-color-field">
                  Background color
                  <input
                    type="color"
                    value={homeCardForm.bgColor}
                    onChange={(event) => setHomeCardForm({ ...homeCardForm, bgColor: event.target.value })}
                  />
                </label>
                <label className="home-card-form-field is-wide">
                  Conversation starter
                  <textarea
                    className="home-content-input"
                    maxLength={500}
                    rows={4}
                    required
                    value={homeCardForm.starterPrompt}
                    onChange={(event) => setHomeCardForm({ ...homeCardForm, starterPrompt: event.target.value })}
                    placeholder="What should the AI ask the learner?"
                  />
                </label>
              </div>

              <div className="modal-actions">
                <button type="button" className="home-card-cancel" onClick={() => setShowHomeCardModal(false)}>Cancel</button>
                <button type="submit" className="action" disabled={homeContentSubmitting || homeCardImageReading}>
                  {homeCardImageReading ? 'Reading image…' : homeContentSubmitting ? 'Saving…' : editingHomeTopicId ? 'Save changes' : 'Add card'}
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}

createRoot(document.getElementById('root')).render(<App />);
