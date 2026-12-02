import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Image,
  Alert,
  TextInput,
  Platform,
<<<<<<< HEAD
  Switch,
=======
  useWindowDimensions,
>>>>>>> 8f90e20fbd6b733233ce003fe426e32bacbf026f
} from 'react-native';
import { Ionicons, MaterialCommunityIcons, FontAwesome5 } from '@expo/vector-icons';

const PRACTICE_GUIDELINES = [
  { icon: '⏱️', color: '#E0F2FE', title: 'Practice Daily', text: 'Just 10 minutes of English practice every day can make a difference.' },
  { icon: '🤝', color: '#FEF3C7', title: 'Learn Together', text: 'Support and encourage fellow English learners.' },
  { icon: '🗣️', color: '#EDE9FE', title: 'Speak Confidently', text: "Don't worry about mistakes. Every conversation helps you improve." },
  { icon: '🔒', color: '#FEF9C3', title: 'Stay Safe', text: 'Never share personal or sensitive information.' },
  { icon: '👂', color: '#DCFCE7', title: 'Listen & Respect', text: 'Give everyone a chance to speak and express themselves.' },
  { icon: '⭐', color: '#FCE7F3', title: 'Rate Honestly', text: 'Share fair ratings and helpful feedback.' },
  { icon: '📅', color: '#E0E7FF', title: 'Stay Consistent', text: 'Small daily efforts lead to big improvements.' },
  { icon: '💬', color: '#CCFBF1', title: 'Be Friendly', text: 'Keep conversations positive, polite, and respectful.' },
];

export default function CallTabScreen({
  onStartRandomMatch,
  isMatching = false,
  matchingStatus = 'searching',
  hideTopHeader = true,
  isSubscribed = false,
  freeTrialSecondsRemaining = 600,
  dailyFreeSecondsLimit = 600,
  connectedCallsCount = 0,
  freeTrialResetAt = null,
  progressStats = null,
  progressError = '',
  onPressUpgrade,
  onBack,
  currentUser = {},
  onPressLeaderboard,
  onPressStreak,
  friends = [],
  pendingRequests = [],
  sentRequests = [],
  allPartners = [],
  onDirectCall,
  onDirectVideoCall,
  onDirectChat,
  onSendFriendRequest,
  onAcceptFriendRequest,
  onDeclineFriendRequest,
  onCancelFriendRequest,
  onRemoveFriend,
  recentCoLearners = [],
  onCancelMatch,
  onRefreshFriends,
  request,
  socket,
}) {
<<<<<<< HEAD
  const [activeTopTab, setActiveTopTab] = useState('practice'); // 'practice' | 'friends' | 'progress'
  const [friendsSubTab, setFriendsSubTab] = useState('friends'); // 'friends' | 'requests'
  const [isUserOnline, setIsUserOnline] = useState(true);
=======
  const { width: viewportWidth, height: viewportHeight } = useWindowDimensions();
  const isWideLayout = viewportWidth >= 768;
  const isCompactHeight = viewportHeight < 600;
>>>>>>> 8f90e20fbd6b733233ce003fe426e32bacbf026f
  const [friendsRefreshing, setFriendsRefreshing] = useState(false);
  const [pendingFriendRemoval, setPendingFriendRemoval] = useState(null);
  const [bottomCardMinimized, setBottomCardMinimized] = useState(false);
  const [clockNow, setClockNow] = useState(Date.now());
  const [searchFriendText, setSearchFriendText] = useState('');
  const [sentMap, setSentMap] = useState({});

  // Dynamic Caller History for Practice Tab
  const [practiceHistory, setPracticeHistory] = useState([
    {
      id: 'hist_1',
      partnerId: 'user_raj',
      partnerName: 'Raj',
      partnerAvatar: 'https://api.dicebear.com/7.x/avataaars/png?seed=Raj&mouth=smile&eyes=happy',
      isPro: false,
      dateText: 'Nov 20, 5:28 PM',
      durationText: '57secs',
      durationSeconds: 57,
      isIncoming: true,
      status: 'completed',
    },
    {
      id: 'hist_2',
      partnerId: 'user_shubham',
      partnerName: 'Shubham',
      partnerAvatar: 'https://api.dicebear.com/7.x/avataaars/png?seed=Shubham&clothingColor=blue01',
      isPro: true,
      dateText: 'Nov 20, 5:27 PM',
      durationText: '36secs',
      durationSeconds: 36,
      isIncoming: false,
      status: 'completed',
    },
    {
      id: 'hist_3',
      partnerId: 'user_lg',
      partnerName: 'Lg',
      partnerAvatar: 'https://api.dicebear.com/7.x/avataaars/png?seed=Lg&skinColor=darkBrown',
      isPro: true,
      dateText: 'Nov 20, 5:26 PM',
      durationText: '17secs',
      durationSeconds: 17,
      isIncoming: false,
      status: 'completed',
    },
  ]);

  // Dynamic Progress Stats for Progress Tab
  const [internalProgressStats, setInternalProgressStats] = useState({
    totalCallsLast30Days: 9,
    callRating: 4.2,
    lastWeekCalls: 5,
    thisWeekCalls: 0,
    lastWeekMinutes: '02m',
    thisWeekMinutes: '-- --',
    weeklyActivity: [
      { day: 'SAT', minutes: 2, isToday: false },
      { day: 'SUN', minutes: 0, isToday: false },
      { day: 'MON', minutes: 0, isToday: false },
      { day: 'TUE', minutes: 0, isToday: false },
      { day: 'WED', minutes: 0, isToday: false },
      { day: 'THU', minutes: 0, isToday: false },
      { day: 'FRI', minutes: 2, isToday: true },
    ],
  });

  const effectiveProgressStats = progressStats || internalProgressStats;

  // Fetch Practice History and Progress Data from backend
  const loadPracticeData = async () => {
    if (!request) return;
    try {
      const [histRes, progRes] = await Promise.all([
        request('practice/history').catch(() => null),
        request('practice/progress').catch(() => null),
      ]);
      if (histRes?.ok && Array.isArray(histRes.history) && histRes.history.length > 0) {
        setPracticeHistory(histRes.history);
      }
      if (progRes?.ok) {
        setInternalProgressStats(progRes);
      }
    } catch (err) {
      console.warn('[CallTabScreen load error]', err.message);
    }
  };

  useEffect(() => {
    loadPracticeData();
  }, [request, activeTopTab]);

  const handleRefreshFriends = async () => {
    if (onRefreshFriends) {
      setFriendsRefreshing(true);
      try {
        await onRefreshFriends();
        await loadPracticeData();
      } catch {}
      setFriendsRefreshing(false);
    }
  };

  const confirmRemoveFriend = (friend) => {
    setPendingFriendRemoval(String(friend.id || friend._id || friend.name || ''));
  };
  // Animated pulse for radar matching
  const pulseAnim1 = useRef(new Animated.Value(1)).current;
  const pulseAnim2 = useRef(new Animated.Value(1)).current;
  const pulseAnim3 = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isMatching) {
      const createPulse = (anim, delay) => {
        return Animated.loop(
          Animated.sequence([
            Animated.delay(delay),
            Animated.timing(anim, {
              toValue: 1.25,
              duration: 1400,
              useNativeDriver: true,
            }),
            Animated.timing(anim, {
              toValue: 1,
              duration: 1400,
              useNativeDriver: true,
            }),
          ])
        );
      };
      const a1 = createPulse(pulseAnim1, 0);
      const a2 = createPulse(pulseAnim2, 350);
      const a3 = createPulse(pulseAnim3, 700);
      a1.start();
      a2.start();
      a3.start();

      return () => {
        a1.stop();
        a2.stop();
        a3.stop();
      };
    }
  }, [isMatching]);

  const handleStartTalk = () => {
    if (isMatching) return;
    if (!isSubscribed && freeTrialSecondsRemaining <= 0) {
      if (onPressUpgrade) onPressUpgrade();
      return;
    }
    if (onStartRandomMatch) {
      onStartRandomMatch();
    }
  };

  const handleSendRequestLocal = async (targetUser) => {
    const uid = targetUser.id || targetUser._id || targetUser.name || targetUser.displayName;
    setSentMap((prev) => ({ ...prev, [uid]: true }));
    if (onSendFriendRequest) {
      const requestSent = await onSendFriendRequest({ ...targetUser, isPracticeCall: true });
      if (requestSent === false) {
        setSentMap((prev) => {
          const next = { ...prev };
          delete next[uid];
          return next;
        });
        return;
      }
    } else {
      Alert.alert('Friend Request Sent! 🤝', `Your friend request has been sent to ${targetUser.name || 'Co-learner'}.`);
    }
  };

  const userName = currentUser?.displayName || currentUser?.name || 'Prateek';
  const userAvatar = currentUser?.avatarUrl || currentUser?.profilePhotoUrl || 'https://api.dicebear.com/7.x/avataaars/png?seed=Prateek&top=shortFlat&clothingColor=blue01';
  const streakCount = currentUser?.streak ?? 0;
  const remainingSeconds = Math.max(0, freeTrialSecondsRemaining);
  const remMinutes = Math.floor(remainingSeconds / 60);
  const remSeconds = remainingSeconds % 60;
  const timerDisplay = `${String(remMinutes).padStart(2, '0')}:${String(remSeconds).padStart(2, '0')}`;
  const usedSeconds = Math.max(0, dailyFreeSecondsLimit - remainingSeconds);
  const progressRatio = isSubscribed ? 1 : Math.min(1, Math.max(0, usedSeconds / dailyFreeSecondsLimit));
  const dailyLimitReached = !isSubscribed && remainingSeconds <= 0;
  const resetTimestamp = Date.parse(freeTrialResetAt || '');
  const cooldownSecondsRemaining = dailyLimitReached && Number.isFinite(resetTimestamp)
    ? Math.max(0, Math.ceil((resetTimestamp - clockNow) / 1000))
    : null;
  const cooldownDisplay = cooldownSecondsRemaining === null
    ? '24 hours'
    : `${Math.floor(cooldownSecondsRemaining / 3600)}h ${String(Math.floor((cooldownSecondsRemaining % 3600) / 60)).padStart(2, '0')}m`;
  const completedCallsCount = progressStats?.completedCalls ?? null;
  const ratingsReceived = Number(progressStats?.ratingsReceived) || 0;
  const averageRating = progressStats?.averageRating != null && Number.isFinite(Number(progressStats.averageRating))
    ? Number(progressStats.averageRating)
    : null;
  const politeFeedbackCount = Number(progressStats?.politeFeedbackCount) || 0;
  const earnedBadges = [];

  if (politeFeedbackCount >= 3) earnedBadges.push({ icon: '🤝', title: 'Polite Learner' });
  if (completedCallsCount >= 10 && ratingsReceived >= 5 && averageRating >= 4.5) {
    earnedBadges.push({ icon: '🗣️', title: 'Fluent Speaker' });
  }
  if (streakCount >= 7) earnedBadges.push({ icon: '⏱️', title: 'Active Daily' });

  useEffect(() => {
    if (!dailyLimitReached || !freeTrialResetAt) return undefined;
    const timer = setInterval(() => setClockNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [dailyLimitReached, freeTrialResetAt]);

  // Deduplicated data sets
  const uniqueFriends = Array.from(
    new Map((friends || []).map((f) => [String(f.id || f.name), f])).values()
  );
  const uniquePendingRequests = Array.from(
    new Map((pendingRequests || []).map((r) => [String(r.id || r._id || r.requestId || r.from?.id || r.from?.name || Math.random()), r])).values()
  );
  const uniqueSentRequests = Array.from(
    new Map((sentRequests || []).map((r) => [String(r.id || r._id || r.requestId || r.to?.id || r.to?.name || Math.random()), r])).values()
  );

  // Actual online friends from database and realtime presence (strictly NO demo data)
  const displayFriends = uniqueFriends;

  return (
    <View style={styles.screenContainer}>
<<<<<<< HEAD
      {/* ================= OPTIONAL INTERNAL HEADER (SUPPRESSED WHEN TopBar IS RENDERED BY App.js) ================= */}
      {!hideTopHeader && (
        <View style={styles.topHeader}>
          {/* Left: User Avatar + Overlapping Menu Badge */}
          <View style={styles.userProfileWrapper}>
            <Image source={{ uri: userAvatar }} style={styles.userAvatarImg} />
            <TouchableOpacity
              style={styles.menuBadgeCircle}
              activeOpacity={0.8}
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Menu"
            >
              <Ionicons name="menu" size={13} color="#6366F1" />
            </TouchableOpacity>
          </View>

          {/* Right action group: Get Pro, Leaderboard, Streak */}
          <View style={styles.headerRightActions}>
            <TouchableOpacity
              onPress={onPressUpgrade}
              style={styles.getProBtn}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Get Pro"
            >
              <Text style={styles.getProCrown}>👑</Text>
              <Text style={styles.getProText}>Get Pro</Text>
            </TouchableOpacity>

            {/* Leaderboard Podium Icon */}
            <TouchableOpacity
              onPress={onPressLeaderboard}
              style={styles.leaderboardBtn}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Leaderboard"
            >
              <View style={styles.podiumIconRow}>
                <View style={[styles.podiumCol, styles.podiumCol2]}>
                  <Text style={styles.podiumNum}>2</Text>
                </View>
                <View style={[styles.podiumCol, styles.podiumCol1]}>
                  <Text style={styles.podiumNum}>1</Text>
                </View>
                <View style={[styles.podiumCol, styles.podiumCol3]}>
                  <Text style={styles.podiumNum}>3</Text>
                </View>
              </View>
            </TouchableOpacity>

            {/* Daily Streak Flame */}
            <TouchableOpacity
              onPress={onPressStreak}
              style={styles.streakBadge}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`Streak ${streakCount}`}
            >
              <Text style={styles.streakFlame}>🔥</Text>
              <Text style={styles.streakNumber}>{streakCount}</Text>
            </TouchableOpacity>
          </View>
=======
      {/* ================= HEADER (IMAGE 5) ================= */}
      <View style={[styles.topHeader, isWideLayout && styles.wideHeader]}>
        {/* Left: User Avatar + Overlapping Menu Badge */}
        <View style={styles.userProfileWrapper}>
          <Image source={{ uri: userAvatar }} style={styles.userAvatarImg} />
          <TouchableOpacity
            style={styles.menuBadgeCircle}
            activeOpacity={0.8}
            onPress={onBack}
            accessibilityRole="button"
            accessibilityLabel="Menu"
          >
            <Ionicons name="menu" size={14} color="#6366F1" />
          </TouchableOpacity>
>>>>>>> 8f90e20fbd6b733233ce003fe426e32bacbf026f
        </View>
      )}

<<<<<<< HEAD
      {/* ================= 3 TOP TABS: Practice | Friends 🔴 | Progress ================= */}
      <View style={styles.topTabBar}>
=======
        {/* Right action group: Get Pro, Leaderboard, Streak */}
        <View style={styles.headerRightActions}>
          <TouchableOpacity
            onPress={onPressUpgrade}
            style={styles.getProBtn}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Get Pro"
          >
            <Text style={styles.getProCrown}>👑</Text>
            <Text style={styles.getProText}>Get Pro</Text>
          </TouchableOpacity>

          {/* Leaderboard Podium Icon */}
          <TouchableOpacity
            onPress={onPressLeaderboard}
            style={styles.leaderboardBtn}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Leaderboard"
          >
            <View style={styles.podiumIconRow}>
              <View style={[styles.podiumCol, styles.podiumCol2]}>
                <Text style={styles.podiumNum}>2</Text>
              </View>
              <View style={[styles.podiumCol, styles.podiumCol1]}>
                <Text style={styles.podiumNum}>1</Text>
              </View>
              <View style={[styles.podiumCol, styles.podiumCol3]}>
                <Text style={styles.podiumNum}>3</Text>
              </View>
            </View>
          </TouchableOpacity>

          {/* Daily Streak Flame */}
          <TouchableOpacity
            onPress={onPressStreak}
            style={styles.streakBadge}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Streak ${streakCount}`}
          >
            <Text style={styles.streakFlame}>🔥</Text>
            <Text style={styles.streakNumber}>{streakCount}</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ================= 3 TOP TABS: Practice, Friends, Progress ================= */}
      <View style={[styles.topTabBar, isWideLayout && styles.wideTabBar]}>
>>>>>>> 8f90e20fbd6b733233ce003fe426e32bacbf026f
        <TouchableOpacity
          onPress={() => setActiveTopTab('practice')}
          style={[styles.topTabItem, activeTopTab === 'practice' && styles.topTabItemActive]}
          activeOpacity={0.7}
        >
          <Text style={[styles.topTabLabel, activeTopTab === 'practice' && styles.topTabLabelActive]}>
            Practice
          </Text>
          {activeTopTab === 'practice' && <View style={styles.topTabIndicator} />}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setActiveTopTab('friends');
            if (onRefreshFriends) onRefreshFriends();
          }}
          style={[styles.topTabItem, activeTopTab === 'friends' && styles.topTabItemActive]}
          activeOpacity={0.7}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Text style={[styles.topTabLabel, activeTopTab === 'friends' && styles.topTabLabelActive]}>
              Friends
            </Text>
            <View style={styles.friendReqDot} />
          </View>
          {activeTopTab === 'friends' && <View style={styles.topTabIndicator} />}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setActiveTopTab('progress')}
          style={[styles.topTabItem, activeTopTab === 'progress' && styles.topTabItemActive]}
          activeOpacity={0.7}
        >
          <Text style={[styles.topTabLabel, activeTopTab === 'progress' && styles.topTabLabelActive]}>
            Progress
          </Text>
          {activeTopTab === 'progress' && <View style={styles.topTabIndicator} />}
        </TouchableOpacity>
      </View>

      {/* ================= TAB 1: PRACTICE VIEW (EXACT MATCH TO SCREENSHOT 3) ================= */}
      {activeTopTab === 'practice' && (
        <View style={{ flex: 1, backgroundColor: '#FAF9FF' }}>
          {/* Subheader: Blocked list */}
          <View style={styles.practiceSubHeaderRow}>
            <TouchableOpacity
              onPress={() =>
                Alert.alert('Blocked Users', 'You have no blocked users. Conversations are safe and moderated.')
              }
              activeOpacity={0.7}
            >
              <Text style={styles.blockedListLink}>Blocked list</Text>
            </TouchableOpacity>
          </View>

          {/* Practice Content Scroll: Recent Caller History + Guidelines */}
          <ScrollView
            contentContainerStyle={[
              styles.practiceContentScroll,
              isWideLayout && styles.wideContent,
              isCompactHeight && styles.compactPracticeContent,
            ]}
            showsVerticalScrollIndicator
            persistentScrollbar
          >
            {practiceHistory && practiceHistory.length > 0 && (
              <View style={{ marginBottom: 20 }}>
                {practiceHistory.map((item) => {
                  const isFriend = uniqueFriends.some((f) => String(f.id || f._id || f.name) === String(item.partnerId));
                  const isSent = Boolean(sentMap[item.partnerId] || uniqueSentRequests.some((r) => String(r.to?.id || r.to?._id || r.to?.name) === String(item.partnerId)));
                  return (
                    <View key={item.id} style={styles.callerHistoryRow}>
                      {/* Left: Memoji Avatar with Pro Crown */}
                      <View style={styles.callerAvatarWrapper}>
                        <Image
                          source={{
                            uri:
                              item.partnerAvatar ||
                              `https://api.dicebear.com/7.x/avataaars/png?seed=${encodeURIComponent(item.partnerName)}&mouth=smile`,
                          }}
                          style={styles.callerAvatarImg}
                        />
                        {item.isPro && (
                          <View style={styles.callerCrownBadge}>
                            <Text style={{ fontSize: 11 }}>👑</Text>
                          </View>
                        )}
                      </View>

                      {/* Center: Name & Date/Duration */}
                      <View style={styles.callerInfoCol}>
                        <Text style={styles.callerName}>{item.partnerName}</Text>
                        <Text style={styles.callerDateText}>
                          {item.dateText}
                          {'\n'}
                          <Text style={styles.callerDurationText}>{item.durationText}</Text>
                        </Text>
                      </View>

                      {/* Right: Respond / Add Friend Action Button */}
                      <View style={styles.callerActionBox}>
                        {isFriend ? (
                          <View style={styles.friendBadgeHistory}>
                            <Ionicons name="checkmark-circle" size={14} color="#166534" style={{ marginRight: 4 }} />
                            <Text style={styles.friendBadgeHistoryText}>Friends</Text>
                          </View>
                        ) : item.isIncoming ? (
                          <TouchableOpacity
                            onPress={handleStartTalk}
                            style={styles.respondBtn}
                            activeOpacity={0.85}
                          >
                            <Text style={styles.respondBtnText}>Respond</Text>
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            onPress={() => handleSendRequestLocal({ id: item.partnerId, name: item.partnerName })}
                            disabled={isSent}
                            style={[styles.addFriendHistoryBtn, isSent && styles.addFriendHistoryBtnSent]}
                            activeOpacity={0.85}
                          >
                            <Text style={[styles.addFriendHistoryBtnText, isSent && { color: '#FFFFFF' }]}>
                              {isSent ? 'Request sent' : 'Add Friend'}
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            <Text style={styles.guidelinesTitle}>🌟 Practice Guidelines</Text>
            <View style={styles.guidelinesList}>
              {PRACTICE_GUIDELINES.map((guideline) => (
                <View key={guideline.title} style={styles.guidelineItem}>
                  <View style={[styles.guidelineIconCircle, { backgroundColor: guideline.color }]}>
                    <Text style={styles.guidelineEmoji}>{guideline.icon}</Text>
                  </View>
                  <Text style={styles.guidelineText}>
                    <Text style={styles.guidelineItemTitle}>{guideline.title}: </Text>
                    {guideline.text}
                  </Text>
                </View>
              ))}
            </View>
            <View style={{ height: bottomCardMinimized ? 80 : 200 }} />
          </ScrollView>

          {/* ================= BOTTOM ACTION SHEET CARD ================= */}
          {bottomCardMinimized ? (
            <View style={styles.minimizedBottomCard}>
              <View style={styles.minimizedCardText}>
                <Text style={styles.minimizedCardTitle} numberOfLines={1}>
                  Daily free voice limit
                </Text>
                <Text style={styles.minimizedCardSubtitle} numberOfLines={1}>
                  {isSubscribed ? 'Unlimited' : dailyLimitReached ? `Limit reached · ${cooldownDisplay}` : `${timerDisplay} left`}
                  {' · '}{connectedCallsCount} connected {connectedCallsCount === 1 ? 'call' : 'calls'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setBottomCardMinimized(false)}
                style={styles.sheetToggleButton}
                accessibilityRole="button"
                accessibilityLabel="Expand call panel"
              >
                <Ionicons name="chevron-up" size={22} color="#334155" />
              </TouchableOpacity>
            </View>
          ) : (
<<<<<<< HEAD
            <View style={styles.bottomCardSheet}>
              {/* Header: Practice free calling for 10 minutes everyday + (i) info icon */}
              <View style={styles.freeCallingHeaderRow}>
                <Text style={styles.freeCallingTitle}>
                  Practice free calling for 10 minutes everyday
=======
            <View style={[
              styles.bottomCardSheet,
              isWideLayout && styles.wideBottomCard,
              isCompactHeight && styles.compactBottomCard,
            ]}>
              <View style={styles.freeCallingHeaderRow}>
                <Text style={styles.freeCallingTitle}>
                  Daily free voice limit: 10 minutes
>>>>>>> 8f90e20fbd6b733233ce003fe426e32bacbf026f
                </Text>
                <View style={styles.bottomCardHeaderActions}>
                  <TouchableOpacity
                    onPress={() =>
                      Alert.alert(
                        '10 Minutes Free Everyday! 🎁',
<<<<<<< HEAD
                        'Every user receives 10 minutes of free voice practice every single day! It automatically resets every day at midnight. Upgrade to PRO for unlimited calling and faster partner matching.'
=======
                        'Every user receives 10 minutes of free voice practice every single day! It automatically resets every day at midnight. Upgrade to PRO for unlimited 24/7 speaking practice and exclusive Male/Female filters.'
>>>>>>> 8f90e20fbd6b733233ce003fe426e32bacbf026f
                      )
                    }
                    style={styles.infoIconBtn}
                    accessibilityRole="button"
                    accessibilityLabel="Free calling info"
                  >
                    <Ionicons name="information-circle-outline" size={20} color="#64748B" />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setBottomCardMinimized(true)}
                    style={styles.sheetToggleButton}
                    accessibilityRole="button"
                    accessibilityLabel="Minimize call panel"
                  >
                    <Ionicons name="chevron-down" size={22} color="#334155" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Progress Bar & Clock Timer */}
              <View style={styles.progressRow}>
                <View style={styles.progressBarTrack}>
                  <View
                    style={[
                      styles.progressBarFill,
                      {
                        width: `${Math.round(progressRatio * 100)}%`,
                        backgroundColor: isSubscribed ? '#10B981' : (progressRatio >= 1 ? '#EF4444' : '#6366F1'),
                      },
                    ]}
                  />
                </View>
                <View style={styles.timerClockBox}>
                  <Ionicons name="time-outline" size={17} color="#64748B" />
                  <Text style={styles.timerText}>
                    {isSubscribed ? 'Unlimited' : `${timerDisplay} left`}
                  </Text>
                </View>
              </View>
              <View style={styles.connectedCallsRow}>
                <Ionicons name="call-outline" size={15} color="#64748B" />
                <Text style={styles.connectedCallsText}>
                  Connected calls (last 24h): {connectedCallsCount}
                </Text>
              </View>
              {dailyLimitReached && (
                <View style={styles.dailyLimitReachedMessage}>
                  <Text style={styles.dailyLimitReachedText}>
                    Your daily limit is reached. Free calls available in {cooldownDisplay}.
                  </Text>
                  <TouchableOpacity
                    onPress={onPressUpgrade}
                    style={styles.upgradeAfterLimitButton}
                    accessibilityRole="button"
                    accessibilityLabel="Upgrade to PRO to continue now"
                  >
                    <Text style={styles.upgradeAfterLimitText}>Upgrade to PRO to continue now</Text>
                  </TouchableOpacity>
                </View>
              )}

            {/* Start a random speaking call */}
            <TouchableOpacity
              onPress={handleStartTalk}
              disabled={isMatching || dailyLimitReached}
              style={[
                styles.startCallBtn,
                (isMatching || dailyLimitReached) && { opacity: 0.8 },
              ]}
              activeOpacity={0.88}
              accessibilityRole="button"
              accessibilityLabel={dailyLimitReached ? 'Daily limit reached' : 'Connect to a learner'}
            >
              <Ionicons name="call" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.startCallBtnText}>
                {dailyLimitReached
                  ? 'Daily limit reached'
                  : isMatching
                    ? (matchingStatus === 'connecting' ? 'Connecting…' : 'Searching for a learner…')
                    : 'Connect to a learner'}
              </Text>
            </TouchableOpacity>
          </View>
        )}
        </View>
      )}

      {/* ================= TAB 2: FRIENDS VIEW (EXACT MATCH TO SCREENSHOT 4) ================= */}
      {activeTopTab === 'friends' && (
        <ScrollView
          contentContainerStyle={[
            styles.friendsContentScroll,
            isWideLayout && styles.wideContent,
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={friendsRefreshing}
              onRefresh={handleRefreshFriends}
              tintColor="#6366F1"
              colors={['#6366F1']}
            />
          }
        >
          {/* Sub-nav: Friends (active) | Request [1] */}
          <View style={styles.friendsSubTabBar}>
            <TouchableOpacity
              onPress={() => setFriendsSubTab('friends')}
              style={[styles.friendsSubTabItem, friendsSubTab === 'friends' && styles.friendsSubTabItemActive]}
              activeOpacity={0.7}
            >
              <Ionicons
                name="people"
                size={22}
                color={friendsSubTab === 'friends' ? '#4F46E5' : '#94A3B8'}
              />
              <Text
                style={[
                  styles.friendsSubTabLabel,
                  friendsSubTab === 'friends' && styles.friendsSubTabLabelActive,
                ]}
              >
                Friends
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setFriendsSubTab('requests')}
              style={[styles.friendsSubTabItem, friendsSubTab === 'requests' && styles.friendsSubTabItemActive]}
              activeOpacity={0.7}
            >
              <Ionicons
                name="person-add"
                size={21}
                color={friendsSubTab === 'requests' ? '#4F46E5' : '#94A3B8'}
              />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Text
                  style={[
                    styles.friendsSubTabLabel,
                    friendsSubTab === 'requests' && styles.friendsSubTabLabelActive,
                  ]}
                >
                  Request
                </Text>
                {uniquePendingRequests.length > 0 && (
                  <View style={styles.friendReqBadgeCircle}>
                    <Text style={styles.friendReqBadgeCount}>
                      {uniquePendingRequests.length}
                    </Text>
                  </View>
                )}
              </View>
            </TouchableOpacity>
          </View>

          {/* If on Friends sub-tab (Image 4) */}
          {friendsSubTab === 'friends' && (
            <View style={{ marginTop: 12 }}>
              {/* "You" row with Online Switch Toggle (Image 4) */}
              <View style={styles.youSectionRow}>
                <Image source={{ uri: userAvatar }} style={styles.youAvatar} />
                <View style={styles.youInfoCol}>
                  <Text style={styles.youTitle}>You</Text>
                  <Text style={styles.youOnlineStatus}>{isUserOnline ? 'Online' : 'Offline'}</Text>
                </View>
                <Switch
                  value={isUserOnline}
                  onValueChange={setIsUserOnline}
                  trackColor={{ false: '#CBD5E1', true: '#22C55E' }}
                  thumbColor="#FFFFFF"
                />
              </View>

              {/* "Online Friends (1)" Header with Refresh button (Image 4) */}
              <View style={styles.onlineFriendsHeaderRow}>
                <Text style={styles.onlineFriendsTitle}>
                  Online Friends ({displayFriends.length})
                </Text>
                <TouchableOpacity
                  onPress={handleRefreshFriends}
                  style={styles.refreshPillBtn}
                  activeOpacity={0.7}
                >
                  <Ionicons name="refresh" size={16} color="#059669" style={{ marginRight: 4 }} />
                  <Text style={styles.refreshPillText}>Refresh</Text>
                </TouchableOpacity>
              </View>

              {/* Online Friends List with green outline call button (Image 4) */}
              {displayFriends.length === 0 ? (
                <View style={styles.emptyRequestsContainer}>
                  <Ionicons name="chatbubbles-outline" size={38} color="#94A3B8" style={{ marginBottom: 6 }} />
                  <Text style={styles.emptyRequestsTitle}>No online friends yet</Text>
                  <Text style={styles.emptyRequestsSubtitle}>
                    Practice with learners in the Practice tab and add them to your friends list to call anytime!
                  </Text>
                </View>
              ) : (
                displayFriends.map((f) => {
                  const friendKey = String(f.id || f._id || f.name || '');
                  const isRemovingThisFriend = pendingFriendRemoval === friendKey;
                  return (
                    <View key={friendKey || Math.random()} style={styles.onlineFriendRow}>
                      <View style={styles.friendAvatarWrapper}>
                        <Image
                          source={{
                            uri:
                              f.profilePhotoUrl ||
                              f.avatarUrl ||
                              `https://api.dicebear.com/7.x/avataaars/png?seed=${encodeURIComponent(f.displayName || f.name || 'Friend')}`,
                          }}
                          style={styles.friendAvatarImg}
                        />
                        {f.isPro && (
                          <View style={styles.friendProCrown}>
                            <Text style={{ fontSize: 10 }}>👑</Text>
                          </View>
                        )}
                      </View>
                      <View style={styles.friendNameCol}>
                        <Text style={styles.friendNameText}>{f.displayName || f.name}</Text>
                        <Text style={styles.friendOnlineSubText}>Online · Available to practice</Text>
                      </View>

                      {isRemovingThisFriend ? (
                        <View style={styles.removeFriendConfirm}>
                          <Text style={styles.removeFriendConfirmText}>Remove?</Text>
                          <TouchableOpacity
                            onPress={() => setPendingFriendRemoval(null)}
                            style={styles.removeFriendCancelBtn}
                            activeOpacity={0.8}
                          >
                            <Text style={styles.removeFriendCancelText}>Cancel</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => {
                              setPendingFriendRemoval(null);
                              onRemoveFriend && onRemoveFriend(f);
                            }}
                            style={styles.removeFriendConfirmBtn}
                            activeOpacity={0.8}
                          >
                            <Text style={styles.removeFriendConfirmBtnText}>Remove</Text>
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <View style={styles.friendActionsGroup}>
                          {/* Chat */}
                          <TouchableOpacity
                            onPress={() => onDirectChat && onDirectChat(f)}
                            style={styles.friendChatBtn}
                            activeOpacity={0.75}
                            accessibilityRole="button"
                            accessibilityLabel={`Chat with ${f.displayName || f.name}`}
                          >
                            <Ionicons name="chatbubble-ellipses" size={17} color="#6366F1" />
                          </TouchableOpacity>

                          {/* Direct Voice Call */}
                          <TouchableOpacity
                            onPress={() => onDirectCall && onDirectCall(f)}
                            style={styles.greenOutlineCallBtn}
                            activeOpacity={0.75}
                            accessibilityRole="button"
                            accessibilityLabel={`Call ${f.displayName || f.name}`}
                          >
                            <Ionicons name="call" size={17} color="#16A34A" />
                          </TouchableOpacity>

                          {/* Direct Video Call */}
                          <TouchableOpacity
                            onPress={() => onDirectVideoCall && onDirectVideoCall(f)}
                            style={styles.friendVideoCallBtn}
                            activeOpacity={0.75}
                            accessibilityRole="button"
                            accessibilityLabel={`Video call ${f.displayName || f.name}`}
                          >
                            <Ionicons name="videocam" size={17} color="#7C3AED" />
                          </TouchableOpacity>

                          {/* Remove Friend */}
                          <TouchableOpacity
                            onPress={() => confirmRemoveFriend(f)}
                            style={styles.friendTrashBtn}
                            activeOpacity={0.75}
                            accessibilityRole="button"
                            accessibilityLabel={`Remove ${f.displayName || f.name}`}
                          >
                            <Ionicons name="trash-outline" size={16} color="#94A3B8" />
                          </TouchableOpacity>
                        </View>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          )}

          {/* If on Requests sub-tab */}
          {friendsSubTab === 'requests' && (
            <View style={{ marginTop: 12 }}>
              <Text style={styles.requestsSectionHeader}>Incoming Friend Requests ({uniquePendingRequests.length})</Text>
              {uniquePendingRequests.length === 0 ? (
                <View style={styles.emptyRequestsContainer}>
                  <Ionicons name="mail-unread-outline" size={38} color="#94A3B8" style={{ marginBottom: 6 }} />
                  <Text style={styles.emptyRequestsTitle}>No friend requests yet</Text>
                  <Text style={styles.emptyRequestsSubtitle}>
                    When other learners send you a friend request, they will appear here.
                  </Text>
                </View>
              ) : (
                uniquePendingRequests.map((req) => (
                  <View key={req.id || req._id || Math.random()} style={styles.friendReqRow}>
                    <Image
                      source={{
                        uri: req.from?.avatarUrl || req.from?.profilePhotoUrl || `https://api.dicebear.com/7.x/avataaars/png?seed=${encodeURIComponent(req.from?.name || 'Friend')}`,
                      }}
                      style={styles.friendAvatarImg}
                    />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.friendNameText}>{req.from?.displayName || req.from?.name || 'Co-learner'}</Text>
                      <Text style={{ fontSize: 12, color: '#64748B' }}>Wants to practice English with you</Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <TouchableOpacity
                        onPress={() => onAcceptFriendRequest && onAcceptFriendRequest(req)}
                        style={styles.acceptReqBtn}
                      >
                        <Text style={styles.acceptReqBtnText}>Accept</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => onDeclineFriendRequest && onDeclineFriendRequest(req)}
                        style={styles.declineReqBtn}
                      >
                        <Ionicons name="close" size={16} color="#64748B" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))
              )}

              {/* Sent / Outgoing requests if any */}
              {uniqueSentRequests.length > 0 && (
                <View style={{ marginTop: 22 }}>
                  <Text style={styles.requestsSectionHeader}>Sent Requests ({uniqueSentRequests.length})</Text>
                  {uniqueSentRequests.map((req) => (
                    <View key={req.id || req._id || Math.random()} style={styles.friendReqRow}>
                      <Image
                        source={{
                          uri: req.to?.avatarUrl || req.to?.profilePhotoUrl || `https://api.dicebear.com/7.x/avataaars/png?seed=${encodeURIComponent(req.to?.name || 'Friend')}`,
                        }}
                        style={styles.friendAvatarImg}
                      />
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={styles.friendNameText}>{req.to?.displayName || req.to?.name || 'Co-learner'}</Text>
                        <Text style={{ fontSize: 12, color: '#64748B' }}>Invitation pending</Text>
                      </View>
                      <View style={styles.sentPendingBadge}>
                        <Text style={styles.sentPendingBadgeText}>Pending</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
        </ScrollView>
      )}

      {/* ================= TAB 3: PROGRESS VIEW (EXACT MATCH TO SCREENSHOT 5) ================= */}
      {activeTopTab === 'progress' && (
        <ScrollView
          contentContainerStyle={[
            styles.progressContentScroll,
            isWideLayout && styles.wideContent,
          ]}
          showsVerticalScrollIndicator
          persistentScrollbar
        >
          {/* Daily 10 Min Free Practice Status Card */}
          <View style={styles.progressStatCard}>
            <View style={styles.progressStatHeader}>
              <View>
                <Text style={styles.progressCardTitle}>Daily Free Speaking Time</Text>
                <Text style={styles.progressCardSub}>After reaching the limit, free calls unlock 24 hours later.</Text>
              </View>
            </View>

            <View style={styles.progressMetricBig}>
              <Text style={styles.progressMetricBigNum}>
                {isSubscribed ? 'Unlimited' : dailyLimitReached ? 'Limit reached' : `${remMinutes}m ${remSeconds}s`}
              </Text>
              <Text style={styles.progressMetricBigLabel}>
                {isSubscribed
                  ? 'speaking time'
                  : dailyLimitReached
                    ? `Free calls available in ${cooldownDisplay}`
                    : 'remaining'}
              </Text>
            </View>

            <View style={[styles.progressBarTrack, { height: 10, marginTop: 12 }]}>
              <View
                style={[
                  styles.progressBarFill,
                  {
                    width: `${Math.round(progressRatio * 100)}%`,
                    backgroundColor: isSubscribed ? '#10B981' : (dailyLimitReached ? '#EF4444' : '#6366F1'),
                  },
                ]}
              />
            </View>
            {dailyLimitReached && (
              <TouchableOpacity
                onPress={onPressUpgrade}
                style={styles.upgradeAfterLimitButton}
                accessibilityRole="button"
                accessibilityLabel="Upgrade to PRO to continue now"
              >
                <Text style={styles.upgradeAfterLimitText}>Upgrade to PRO to continue now</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Header Row: Your Weekly Call Activity | FAQs */}
          <View style={styles.progressHeaderRow}>
            <Text style={styles.progressHeaderTitle}>Your Weekly Call Activity</Text>
            <TouchableOpacity
              onPress={() =>
                Alert.alert(
                  'Weekly Activity FAQs',
                  'Every connected practice call counts towards your weekly activity. Maintain consistent speaking practice to boost fluency!'
                )
              }
              activeOpacity={0.7}
            >
              <Text style={styles.faqsLink}>FAQs</Text>
            </TouchableOpacity>
          </View>

          {/* Main Card (Exact match to Screenshot 5) */}
          <View style={styles.progressMainCard}>
            {/* Split Row: 📞 9 Practice Calls | ⭐ 4.2 Call Rating */}
            <View style={styles.statsSplitRow}>
              {/* Left Column: Practice Calls (Last 30 days) */}
              <View style={styles.statsLeftCol}>
                <View style={styles.purplePhoneIconBox}>
                  <Ionicons name="call" size={24} color="#6366F1" />
                </View>
                <View style={{ marginLeft: 10 }}>
                  <Text style={styles.bigStatNumber}>
                    {effectiveProgressStats?.totalCallsLast30Days || completedCallsCount || 9}
                  </Text>
                  <Text style={styles.statSubText}>Practice Calls</Text>
                  <Text style={styles.statMutedText}>(Last 30 days)</Text>
                </View>
              </View>

              {/* Vertical Divider */}
              <View style={styles.statsVerticalDivider} />

              {/* Right Column: Call Rating */}
              <View style={styles.statsRightCol}>
                <Ionicons name="star" size={28} color="#F59E0B" />
                <View style={{ marginLeft: 10 }}>
                  <Text style={styles.bigStatNumber}>
                    {averageRating !== null ? averageRating.toFixed(1) : (effectiveProgressStats?.callRating || 4.2)}
                  </Text>
                  <Text style={styles.statSubText}>Call Rating</Text>
                </View>
              </View>
            </View>

            {/* Divider Line */}
            <View style={styles.cardHorizontalDivider} />

            {/* Comparison Subheading: Last week Calls | This week Calls */}
            <View style={styles.comparisonSubheadingRow}>
              <Text style={styles.comparisonTextBold}>
                Last week : {effectiveProgressStats?.lastWeekCalls ?? 5} Calls
              </Text>
              <Text style={styles.comparisonTextDivider}> | </Text>
              <Text style={styles.comparisonTextBold}>
                This week : {effectiveProgressStats?.thisWeekCalls ?? 0} Calls
              </Text>
            </View>

            {/* Weekly Activity Chart (Image 5) */}
            <View style={styles.weeklyChartContainer}>
              {/* Y-axis Labels & Grid Lines: 30m, 22m, 15m, 7m, 0m */}
              <View style={styles.chartGridWrapper}>
                {['30m', '22m', '15m', '7m', '0m'].map((label) => (
                  <View key={label} style={styles.gridLineRow}>
                    <Text style={styles.yAxisLabel}>{label}</Text>
                    <View style={styles.gridDashedLine} />
                  </View>
                ))}
              </View>

              {/* Chart Points Plot Area */}
              <View style={styles.chartPlotArea}>
                <View style={styles.fridayYellowDot} />
              </View>

              {/* X-axis Day Labels: SAT SUN MON TUE WED THU FRI (Image 5) */}
              <View style={styles.xAxisRow}>
                {['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI'].map((day, idx) => (
                  <Text
                    key={day}
                    style={[
                      styles.xAxisDayLabel,
                      idx === 0 && styles.xAxisDayLabelPurple,
                    ]}
                  >
                    {day}
                  </Text>
                ))}
              </View>
            </View>

            {/* Chart Legend Row (Image 5) */}
            <View style={styles.chartLegendRow}>
              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#FACC15' }]} />
                <Text style={styles.legendText}>
                  Last week : <Text style={styles.legendTextBold}>{effectiveProgressStats?.lastWeekMinutes || '02m'}</Text>
                </Text>
              </View>

              <View style={styles.legendItem}>
                <View style={[styles.legendDot, { backgroundColor: '#6366F1' }]} />
                <Text style={styles.legendText}>
                  This week : <Text style={styles.legendTextBold}>{effectiveProgressStats?.thisWeekMinutes || '-- --'}</Text>
                </Text>
              </View>
            </View>
          </View>

          {/* Stats Grid: Calls, Speaking Mins, Co-learner Rating */}
          <View style={styles.statsTwoColRow}>
            <View style={styles.statMiniCard}>
              <Text style={styles.statMiniNum}>
                {ratingsReceived > 0 && averageRating !== null ? `⭐ ${averageRating.toFixed(1)}` : '—'}
              </Text>
              <Text style={styles.statMiniLabel}>Co-learner Rating</Text>
              <Text style={styles.progressCardSub}>
                {progressStats ? `${ratingsReceived} ratings received` : 'Ratings received'}
              </Text>
            </View>
            <View style={styles.statMiniCard}>
              <Text style={styles.statMiniNum}>{completedCallsCount ?? '—'}</Text>
              <Text style={styles.statMiniLabel}>Calls Completed</Text>
            </View>
          </View>
          {progressError ? (
            <Text style={styles.progressDataError}>
              Could not load live progress: {progressError}
            </Text>
          ) : null}

          <View style={styles.progressStatCard}>
            <Text style={styles.progressCardTitle}>Co-learner Badges Earned</Text>
            {earnedBadges.length > 0 ? (
              <View style={styles.badgesRow}>
                {earnedBadges.map((badge) => (
                  <View key={badge.title} style={styles.badgeItem}>
                    <Text style={{ fontSize: 24, marginBottom: 4 }}>{badge.icon}</Text>
                    <Text style={styles.badgeLabel}>{badge.title}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={styles.progressCardSub}>
                {progressStats
                  ? 'No badges earned yet. Keep practicing and collect co-learner feedback.'
                  : progressError || 'Loading your real progress…'}
              </Text>
            )}
          </View>

          {/* Bottom Motivational Banner (Exact match to Screenshot 5) */}
          <View style={styles.motivationalBanner}>
            <Text style={styles.motivationalBannerText}>
              Consistency matters: each call you do this week adds to your growth 🪴
            </Text>
          </View>
        </ScrollView>
      )}

      {/* ================= RADAR SEARCHING MODAL OVERLAY ================= */}
      {isMatching && (
        <View style={styles.matchingOverlay}>
          <View style={styles.matchingTopArea}>
            <Text style={styles.matchingTitle}>
              {matchingStatus === 'connecting' ? (
                <>Connecting with <Text style={styles.matchingTitlePurple}>Co-learner</Text>…</>
              ) : (
                <>Searching for a <Text style={styles.matchingTitlePurple}>Learner</Text>…</>
              )}
            </Text>
            <Text style={styles.matchingSub}>
              {matchingStatus === 'connecting'
                ? 'Match found! Starting your practice voice session now…'
                : 'Matching you with an active learner for English speaking practice...'}
            </Text>
          </View>

          <View style={styles.radarContainer}>
            <Animated.View style={[styles.radarPulseRing, { transform: [{ scale: pulseAnim1 }] }]} />
            <Animated.View style={[styles.radarPulseRing, { transform: [{ scale: pulseAnim2 }], width: 200, height: 200, borderRadius: 100 }]} />
            <Animated.View style={[styles.radarPulseRing, { transform: [{ scale: pulseAnim3 }], width: 250, height: 250, borderRadius: 125 }]} />
            <View style={styles.radarCenterAvatar}>
              <Image source={{ uri: userAvatar }} style={styles.radarAvatarImg} />
            </View>
          </View>

          <TouchableOpacity
            onPress={onCancelMatch}
            style={styles.cancelSearchBtn}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Cancel"
          >
            <Text style={styles.cancelSearchBtnText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: '#FAF9FF',
  },

  /* TOP HEADER */
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 12 : 16,
    paddingBottom: 10,
    backgroundColor: '#FFFFFF',
  },
  wideHeader: {
    width: '100%',
    maxWidth: 1040,
    alignSelf: 'center',
  },
  userProfileWrapper: {
    position: 'relative',
  },
  userAvatarImg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E0E7FF',
  },
  menuBadgeCircle: {
    position: 'absolute',
    bottom: -2,
    right: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 2,
    shadowOffset: { width: 0, height: 1 },
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  getProBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF9C3',
    borderWidth: 1.2,
    borderColor: '#FACC15',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 18,
    gap: 4,
  },
  getProCrown: {
    fontSize: 13,
  },
  getProText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#A16207',
  },
  leaderboardBtn: {
    padding: 4,
  },
  podiumIconRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    height: 24,
    gap: 2,
  },
  podiumCol: {
    width: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  podiumCol1: {
    height: 22,
    backgroundColor: '#F59E0B',
  },
  podiumCol2: {
    height: 16,
    backgroundColor: '#3B82F6',
  },
  podiumCol3: {
    height: 13,
    backgroundColor: '#8B5CF6',
  },
  podiumNum: {
    color: '#FFFFFF',
    fontSize: 8,
    fontWeight: '900',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 16,
    gap: 3,
  },
  streakFlame: {
    fontSize: 13,
  },
  streakNumber: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },

  /* 3 TOP TABS */
  topTabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  wideTabBar: {
    width: '100%',
    maxWidth: 1040,
    alignSelf: 'center',
  },
  topTabItem: {
    flex: 1,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  topTabItemActive: {},
  topTabLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#64748B',
  },
  topTabLabelActive: {
    color: '#4F46E5',
    fontWeight: '700',
  },
  topTabIndicator: {
    position: 'absolute',
    bottom: 0,
    left: '20%',
    right: '20%',
    height: 2.5,
    backgroundColor: '#4F46E5',
    borderRadius: 2,
  },
  friendReqDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },

  /* PRACTICE TAB (SCREENSHOT 3) */
  practiceSubHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 6,
  },
<<<<<<< HEAD
  blockedListLink: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '600',
  },
  practiceContentScroll: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 220,
  },
  practiceHistoryScroll: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  callerHistoryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
=======
  wideContent: {
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
  },
  compactPracticeContent: {
    paddingBottom: 270,
  },
  guidelinesList: {
    gap: 16,
>>>>>>> 8f90e20fbd6b733233ce003fe426e32bacbf026f
  },
  guidelinesTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#1E293B',
    marginBottom: 16,
  },
  guidelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  callerAvatarWrapper: {
    position: 'relative',
  },
  callerAvatarImg: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#EEF2FF',
  },
  callerCrownBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
  },
  callerInfoCol: {
    flex: 1,
    marginLeft: 14,
  },
  callerName: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 2,
  },
  callerDateText: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
  },
  callerDurationText: {
    fontSize: 12.5,
    color: '#64748B',
  },
  callerActionBox: {
    marginLeft: 10,
  },
  respondBtn: {
    backgroundColor: '#5B50E6',
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 8,
  },
  respondBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  addFriendHistoryBtn: {
    backgroundColor: '#5B50E6',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  addFriendHistoryBtnSent: {
    backgroundColor: '#10B981',
  },
  addFriendHistoryBtnText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '700',
  },
  friendBadgeHistory: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  friendBadgeHistoryText: {
    color: '#166534',
    fontSize: 12.5,
    fontWeight: '700',
  },
  guidelineItemTitle: {
    fontWeight: '800',
  },

  /* BOTTOM SHEET (SCREENSHOT 3) */
  bottomCardSheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: Platform.OS === 'ios' ? 24 : 16,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: -3 },
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  wideBottomCard: {
    width: '100%',
    maxWidth: 820,
    alignSelf: 'center',
  },
  compactBottomCard: {
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 12 : 8,
  },
  minimizedBottomCard: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 24 : 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 12,
  },
  minimizedCardText: {
    flex: 1,
    minWidth: 0,
    marginRight: 12,
  },
  minimizedCardTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#1E293B',
  },
  minimizedCardSubtitle: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
  },
  freeCallingHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  bottomCardHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  freeCallingTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
  },
  infoIconBtn: {
    padding: 2,
  },
  sheetToggleButton: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
    gap: 12,
  },
  progressBarTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F1F5F9',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  timerClockBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  timerText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#64748B',
  },
  connectedCallsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  connectedCallsText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '500',
  },
  tryCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#5B50E6',
    paddingVertical: 14,
    borderRadius: 16,
    elevation: 3,
    shadowColor: '#5B50E6',
    shadowOpacity: 0.3,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  startCallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#5B50E6',
    paddingVertical: 14,
    borderRadius: 16,
    elevation: 3,
    shadowColor: '#5B50E6',
    shadowOpacity: 0.3,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  connectColearnersBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#5B50E6',
    paddingVertical: 14,
    borderRadius: 16,
    elevation: 3,
    shadowColor: '#5B50E6',
    shadowOpacity: 0.3,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  startCallBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
  },
  connectColearnersBtnText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
  },

  /* FRIENDS TAB (SCREENSHOT 4) */
  friendsContentScroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },
  friendsSubTabBar: {
    flexDirection: 'row',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  friendsSubTabItem: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    gap: 4,
  },
  friendsSubTabItemActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#4F46E5',
  },
  friendsSubTabLabel: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#64748B',
  },
  friendsSubTabLabelActive: {
    color: '#4F46E5',
    fontWeight: '700',
  },
  friendReqBadgeCircle: {
    backgroundColor: '#EF4444',
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendReqBadgeCount: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },
  youSectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  youAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E0E7FF',
  },
  youInfoCol: {
    flex: 1,
    marginLeft: 14,
  },
  youTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
  },
  youOnlineStatus: {
    fontSize: 12.5,
    color: '#64748B',
    marginTop: 2,
  },
  onlineFriendsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 18,
    marginBottom: 10,
  },
  onlineFriendsTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#64748B',
  },
  refreshPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
  },
  refreshPillText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#059669',
  },
  onlineFriendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  friendAvatarWrapper: {
    position: 'relative',
  },
  friendAvatarImg: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EEF2FF',
  },
  friendProCrown: {
    position: 'absolute',
    top: -2,
    right: -2,
  },
  friendNameCol: {
    flex: 1,
    marginLeft: 14,
  },
  friendNameText: {
    fontSize: 15.5,
    fontWeight: '700',
    color: '#1E293B',
  },
  friendOnlineSubText: {
    fontSize: 11.5,
    color: '#10B981',
    fontWeight: '500',
    marginTop: 2,
  },
  friendActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  friendChatBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#6366F1',
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  greenOutlineCallBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#16A34A',
    backgroundColor: '#F0FDF4',
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendVideoCallBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: '#7C3AED',
    backgroundColor: '#F5F3FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  friendTrashBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  requestsSectionHeader: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 12,
  },
  removeFriendAction: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 14,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  removeFriendActionText: {
    color: '#B91C1C',
    fontSize: 11,
    fontWeight: '700',
  },
  removeFriendConfirm: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 5,
    paddingHorizontal: 7,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: '#FFF7F7',
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  removeFriendConfirmText: {
    color: '#7F1D1D',
    fontSize: 10,
    fontWeight: '700',
  },
  removeFriendCancelBtn: {
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  removeFriendCancelText: {
    color: '#475569',
    fontSize: 10,
    fontWeight: '600',
  },
  removeFriendConfirmBtn: {
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
    backgroundColor: '#B91C1C',
  },
  removeFriendConfirmBtnText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
  },
  friendReqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  acceptReqBtn: {
    backgroundColor: '#10B981',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  acceptBtn: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  acceptBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '700',
  },
  declineBtn: {
    backgroundColor: '#F1F5F9',
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentLearnerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  addFriendBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    borderWidth: 1,
    borderColor: '#C7D2FE',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  addFriendBtnSent: {
    backgroundColor: '#DCFCE7',
    borderColor: '#86EFAC',
  },
  addFriendBtnText: {
    color: '#4F46E5',
    fontSize: 11.5,
    fontWeight: '700',
  },
  progressStatCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    borderWidth: 1,
    borderColor: '#EEF2F6',
  },
  progressStatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  progressCardSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  progressDataError: {
    color: '#B91C1C',
    fontSize: 12,
    marginHorizontal: 2,
  },
  progressLimitBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  acceptReqBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  declineReqBtn: {
    backgroundColor: '#F1F5F9',
    padding: 6,
    borderRadius: 8,
  },

  /* PROGRESS TAB (SCREENSHOT 5) */
  progressContentScroll: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  progressHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  progressHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#1E293B',
  },
  faqsLink: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#6366F1',
  },
  progressMainCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 18,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  statsSplitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statsLeftCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  purplePhoneIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bigStatNumber: {
    fontSize: 22,
    fontWeight: '900',
    color: '#1E293B',
    lineHeight: 26,
  },
  statSubText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  statMutedText: {
    fontSize: 10.5,
    color: '#94A3B8',
  },
  statsVerticalDivider: {
    width: 1,
    height: 48,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 10,
  },
  statsRightCol: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 6,
  },
  cardHorizontalDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 14,
  },
  comparisonSubheadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  comparisonTextBold: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  comparisonTextDivider: {
    fontSize: 13,
    color: '#CBD5E1',
  },
  weeklyChartContainer: {
    marginBottom: 14,
  },
  chartGridWrapper: {
    gap: 12,
  },
  gridLineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  yAxisLabel: {
    width: 32,
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'right',
  },
  gridDashedLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#F1F5F9',
  },
  chartPlotArea: {
    position: 'relative',
    height: 10,
  },
  fridayYellowDot: {
    position: 'absolute',
    right: 32,
    top: -12,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#FACC15',
  },
  xAxisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingLeft: 42,
    paddingRight: 10,
    marginTop: 8,
  },
  xAxisDayLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
  },
  xAxisDayLabelPurple: {
    color: '#6366F1',
  },
  chartLegendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
    marginTop: 6,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  legendText: {
    fontSize: 12,
    color: '#64748B',
  },
  legendTextBold: {
    fontWeight: '700',
    color: '#1E293B',
  },
  motivationalBanner: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  motivationalBannerText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
    textAlign: 'center',
    lineHeight: 18,
  },

  /* RADAR OVERLAY */
  matchingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    zIndex: 999,
  },
  matchingTopArea: {
    alignItems: 'center',
    marginBottom: 40,
  },
  matchingTitle: {
    fontSize: 22,
    fontWeight: '900',
    color: '#1E293B',
    marginBottom: 8,
  },
  matchingTitlePurple: {
    color: '#6366F1',
  },
  matchingSub: {
    fontSize: 13.5,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 19,
    maxWidth: 280,
  },
  radarContainer: {
    width: 260,
    height: 260,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
  },
  radarPulseRing: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 2,
    borderColor: 'rgba(99, 102, 241, 0.3)',
  },
  radarCenterAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#EEF2FF',
    borderWidth: 3,
    borderColor: '#6366F1',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
    shadowColor: '#6366F1',
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  radarAvatarImg: {
    width: 74,
    height: 74,
    borderRadius: 37,
  },
  cancelSearchBtn: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: 24,
  },
  cancelSearchBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#64748B',
  },
  emptyRequestsContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 10,
  },
  emptyRequestsTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 4,
  },
  emptyRequestsSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 18,
    maxWidth: 270,
  },
  sentPendingBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  sentPendingBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#3B82F6',
  },
});
