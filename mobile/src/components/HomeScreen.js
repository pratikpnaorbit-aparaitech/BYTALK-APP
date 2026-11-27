import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  StyleSheet,
  Dimensions,
  Platform,
  Modal,
  AppState,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

export const GENERAL_TOPICS = [
  {
    id: 'talk_anything',
    title: 'Talk about anything',
    level: 'Easy',
    bars: 1,
    category: 'General',
    icon: 'chatbubbles',
    color: '#8B5CF6',
    bgColor: '#F5F3FF',
    starterPrompt: "Let's have an open and friendly conversation about anything on your mind!",
    graphic: 'people_chatting',
  },
  {
    id: 'daily_routine',
    title: 'Daily routine',
    level: 'Easy',
    bars: 1,
    category: 'General',
    icon: 'sunny',
    color: '#3B82F6',
    bgColor: '#EFF6FF',
    starterPrompt: "Tell me about your daily routine. What does a typical day look like for you?",
    graphic: 'person_walking',
  },
  {
    id: 'improve_vocabulary',
    title: "Let's Improve vocabulary",
    level: 'Easy',
    bars: 1,
    category: 'General',
    icon: 'school',
    color: '#10B981',
    bgColor: '#ECFDF5',
    starterPrompt: "Let's learn and practice new vocabulary words today! What words would you like to explore?",
    graphic: 'classroom_board',
  },
  {
    id: 'childhood_memory',
    title: 'Talk about your childhood memory',
    level: 'Easy',
    bars: 1,
    category: 'General',
    icon: 'balloon',
    color: '#F59E0B',
    bgColor: '#FEF3C7',
    starterPrompt: "What is one of your favorite memories from growing up as a child?",
    graphic: 'child_balloon',
  },
  {
    id: 'travel_destinations',
    title: 'Travel & Dream destinations',
    level: 'Easy',
    bars: 1,
    category: 'General',
    icon: 'airplane',
    color: '#06B6D4',
    bgColor: '#ECFEFF',
    starterPrompt: "Where in the world would you love to travel to next, and why?",
    graphic: 'travel_world',
  },
  {
    id: 'movies_music',
    title: 'Movies & Favorite music',
    level: 'Easy',
    bars: 1,
    category: 'General',
    icon: 'musical-notes',
    color: '#EC4899',
    bgColor: '#FDF2F8',
    starterPrompt: "What kind of movies or music do you enjoy listening to when you relax?",
    graphic: 'headphones_music',
  },
];

export const INTERVIEW_TOPICS = [
  {
    id: 'self_introduction',
    title: 'Tell me about yourself',
    level: 'Easy',
    bars: 1,
    category: 'Interview',
    icon: 'person',
    color: '#6366F1',
    bgColor: '#EEF2FF',
    starterPrompt: "Welcome to your interview practice! Please introduce yourself and your background.",
    graphic: 'interview_handshake',
  },
  {
    id: 'job_interview',
    title: 'Job interview practice',
    level: 'Medium',
    bars: 2,
    category: 'Interview',
    icon: 'briefcase',
    color: '#3B82F6',
    bgColor: '#EFF6FF',
    starterPrompt: "Why are you interested in this position, and what strengths make you a great fit?",
    graphic: 'job_interview',
  },
  {
    id: 'strengths_weaknesses',
    title: 'Strengths & Weaknesses',
    level: 'Medium',
    bars: 2,
    category: 'Interview',
    icon: 'ribbon',
    color: '#10B981',
    bgColor: '#ECFDF5',
    starterPrompt: "What do you consider your greatest strength, and what is an area you are actively improving?",
    graphic: 'strengths_weaknesses',
  },
  {
    id: 'career_aspirations',
    title: 'Future career goals',
    level: 'Medium',
    bars: 2,
    category: 'Interview',
    icon: 'rocket',
    color: '#F59E0B',
    bgColor: '#FEF3C7',
    starterPrompt: "Where do you see your career heading in the next 3 to 5 years?",
    graphic: 'career_aspirations',
  },
];

// Rich, multi-layered professional illustrations matching reference Image 1
function CardIllustration({ type, color, icon, imageUrl }) {
  if (imageUrl) {
    return (
      <View style={styles.illustrationBox}>
        <Image source={{ uri: imageUrl }} style={{ width: 54, height: 54, borderRadius: 12, resizeMode: "cover" }} />
      </View>
    );
  }
  switch (type) {
    case 'people_chatting':
      return (
        <View style={styles.illustrationBox}>
          {/* Ambient soft glow ring */}
          <View style={styles.chatGlowBackdrop} />

          <View style={styles.chattingScene}>
            {/* Person Left (Purple shirt) */}
            <View style={styles.chatFigureCol}>
              <View style={[styles.avatarHead, { backgroundColor: '#7C3AED' }]} />
              <View style={[styles.avatarBody, { backgroundColor: '#8B5CF6' }]} />
            </View>

            {/* Center Table & Floating Speech Bubble */}
            <View style={styles.tableCenterCol}>
              {/* Animated Floating Speech Bubble */}
              <View style={styles.chatBubblePill}>
                <View style={styles.chatDot1} />
                <View style={styles.chatDot2} />
                <View style={styles.chatDot3} />
              </View>

              {/* Table Top Surface with Coffee Mugs */}
              <View style={styles.tableMugRow}>
                <View style={[styles.miniCoffeeMug, { backgroundColor: '#A78BFA' }]} />
                <View style={[styles.miniCoffeeMug, { backgroundColor: '#60A5FA' }]} />
              </View>
              <View style={styles.tableTopSurface} />
              <View style={styles.tablePedestal} />
              <View style={styles.tableBaseFoot} />
            </View>

            {/* Person Right (Blue shirt) */}
            <View style={styles.chatFigureCol}>
              <View style={[styles.avatarHead, { backgroundColor: '#2563EB' }]} />
              <View style={[styles.avatarBody, { backgroundColor: '#3B82F6' }]} />
            </View>
          </View>
        </View>
      );

    case 'person_walking':
      return (
        <View style={styles.illustrationBox}>
          {/* Golden Morning Sun */}
          <View style={styles.morningSunDisc} />

          {/* City Skyline Backdrop */}
          <View style={styles.walkingBackdrop}>
            <View style={[styles.cityBuilding, { height: 26, width: 14 }]} />
            <View style={[styles.cityBuilding, { height: 42, width: 18 }]} />
            <View style={[styles.cityBuilding, { height: 22, width: 12 }]} />
            <View style={[styles.cityBuilding, { height: 35, width: 16 }]} />
          </View>

          {/* Green Foliage Bushes */}
          <View style={styles.greeneryRow}>
            <View style={[styles.greenBush, { width: 14, height: 10, left: 14 }]} />
            <View style={[styles.greenBush, { width: 16, height: 12, right: 14 }]} />
          </View>

          {/* Walking Figure in Electric Blue */}
          <View style={styles.walkingFigureCenter}>
            <Ionicons name="walk" size={34} color="#1D4ED8" />
          </View>
        </View>
      );

    case 'classroom_board':
      return (
        <View style={styles.illustrationBox}>
          {/* Classroom Blackboard Frame */}
          <View style={styles.blackboardFrame}>
            <View style={styles.boardChalkHeader}>
              <Text style={styles.boardAbcText}>A B C</Text>
              <Ionicons name="bulb" size={13} color="#FBBF24" />
            </View>
            <View style={styles.boardChalkDivider} />
            <View style={styles.boardLowerRow}>
              <Ionicons name="school" size={16} color="#34D399" />
              <View style={styles.chalkMiniLine} />
            </View>
          </View>

          {/* Stand Legs */}
          <View style={styles.boardEaselStand}>
            <View style={styles.easelLegLeft} />
            <View style={styles.easelLegRight} />
          </View>
        </View>
      );

    case 'child_balloon':
      return (
        <View style={styles.illustrationBox}>
          {/* Sparkle star in background */}
          <View style={styles.childBackdropSparkle}>
            <Ionicons name="sparkles" size={12} color="#F59E0B" />
          </View>

          <View style={styles.childScene}>
            {/* Smiling Child Avatar */}
            <View style={styles.childAvatarWrap}>
              <Ionicons name="happy" size={32} color="#D97706" />
              <View style={styles.childShirt} />
            </View>

            {/* Glossy Red Balloon on curved string */}
            <View style={styles.balloonCol}>
              <View style={styles.balloonBody}>
                <View style={styles.balloonGloss} />
              </View>
              <View style={styles.balloonKnot} />
              <View style={styles.balloonStringCurve} />
            </View>
          </View>
        </View>
      );

    case 'travel_world':
      return (
        <View style={styles.illustrationBox}>
          <View style={styles.badgeCenterWrap}>
            {/* Globe */}
            <Ionicons name="earth" size={38} color="#0891B2" />

            {/* Orbiting Plane */}
            <View style={styles.airplaneBadgeCorner}>
              <Ionicons name="airplane" size={20} color="#2563EB" />
            </View>

            {/* Dotted Flight Trail */}
            <View style={styles.flightTrailArc} />
          </View>
        </View>
      );

    case 'headphones_music':
      return (
        <View style={styles.illustrationBox}>
          {/* Soundwave equalizer bars */}
          <View style={styles.soundwavesBackdrop}>
            <View style={[styles.soundwaveBar, { height: 12, backgroundColor: '#F472B6' }]} />
            <View style={[styles.soundwaveBar, { height: 22, backgroundColor: '#C084FC' }]} />
            <View style={[styles.soundwaveBar, { height: 16, backgroundColor: '#60A5FA' }]} />
            <View style={[styles.soundwaveBar, { height: 24, backgroundColor: '#F472B6' }]} />
            <View style={[styles.soundwaveBar, { height: 14, backgroundColor: '#C084FC' }]} />
          </View>

          <View style={styles.badgeCenterWrap}>
            {/* Studio Headphones */}
            <Ionicons name="headset" size={38} color="#DB2777" />

            {/* Dancing Musical Notes */}
            <View style={styles.musicBadgeCorner}>
              <Ionicons name="musical-notes" size={19} color="#9333EA" />
            </View>
          </View>
        </View>
      );

    case 'interview_handshake':
      return (
        <View style={styles.illustrationBox}>
          <View style={styles.badgeCenterWrap}>
            {/* Professional handshake figures */}
            <Ionicons name="people" size={34} color="#4F46E5" />

            {/* Verified checkmark badge */}
            <View style={styles.checkBadgeCorner}>
              <Ionicons name="checkmark-circle" size={17} color="#10B981" />
            </View>
          </View>
        </View>
      );

    case 'job_interview':
      return (
        <View style={styles.illustrationBox}>
          <View style={styles.badgeCenterWrap}>
            {/* Executive Briefcase */}
            <Ionicons name="briefcase" size={34} color="#2563EB" />

            {/* Ascending Career Trend Arrow */}
            <View style={styles.trendBadgeCorner}>
              <Ionicons name="trending-up" size={18} color="#059669" />
            </View>
          </View>
        </View>
      );

    case 'strengths_weaknesses':
      return (
        <View style={styles.illustrationBox}>
          <View style={styles.badgeCenterWrap}>
            {/* First Place Ribbon */}
            <Ionicons name="ribbon" size={36} color="#059669" />

            {/* Gleaming Star Medal */}
            <View style={styles.starBadgeCorner}>
              <Ionicons name="star" size={15} color="#D97706" />
            </View>
          </View>
        </View>
      );

    case 'career_aspirations':
      return (
        <View style={styles.illustrationBox}>
          <View style={styles.badgeCenterWrap}>
            {/* Space Rocket Launching */}
            <Ionicons name="rocket" size={36} color="#EA580C" />

            {/* Star Sparkles */}
            <View style={styles.sparkleBadgeCorner}>
              <Ionicons name="sparkles" size={16} color="#EAB308" />
            </View>
          </View>
        </View>
      );

    default:
      return (
        <View style={styles.illustrationBox}>
          <Ionicons name={icon || 'chatbubbles'} size={34} color={color || '#8B5CF6'} />
        </View>
      );
  }
}

export default function HomeScreen({
  user,
  onSelectTopic,
  onPressGetPro,
  onPressHistory,
  isPro = false,
  freeCreditsRemaining = 5,
  request,
  socket,
  apiBaseUrl = '',
}) {
  const [publishedSections, setPublishedSections] = useState(null);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [selectedSectionId, setSelectedSectionId] = useState(null);
  const [dynamicCards, setDynamicCards] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchCards = async () => {
    try {
      if (request) {
        const res = await request('homepage-cards');
        if (res && res.cards && Array.isArray(res.cards) && res.cards.length > 0) {
          setDynamicCards(res.cards);
        }
      }
    } catch (e) {
      console.log('[HomeScreen] fetchCards notice:', e.message);
    }
  };

  useEffect(() => {
    fetchCards();
  }, [request]);

  // Real-time synchronization with Admin dashboard & App foreground
  useEffect(() => {
    if (socket) {
      const handleUpdate = () => {
        fetchCards();
      };
      socket.on('homepage-cards:updated', handleUpdate);
      return () => {
        socket.off('homepage-cards:updated', handleUpdate);
      };
    }
  }, [socket]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        fetchCards();
      }
    });
    return () => sub.remove();
  }, []);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchCards();
    setRefreshing(false);
  };

  // Live countdown timer state (hours, minutes, seconds)
  const [timeLeft, setTimeLeft] = useState({ hours: 13, minutes: 15, seconds: 18 });

  useEffect(() => {
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev.seconds > 0) {
          return { ...prev, seconds: prev.seconds - 1 };
        } else if (prev.minutes > 0) {
          return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        } else if (prev.hours > 0) {
          return { hours: prev.hours - 1, minutes: 59, seconds: 59 };
        }
        return { hours: 23, minutes: 59, seconds: 59 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let loading = false;
    if (!request) return undefined;

    const loadPublishedSections = async () => {
      if (loading) return;
      loading = true;
      try {
        const content = await request('home-content');
        if (!cancelled && Array.isArray(content.sections)) setPublishedSections(content.sections);
      } catch (error) {
        if (!cancelled) console.warn('[Home content] Could not load published sections:', error.message);
      } finally {
        loading = false;
      }
    };

    loadPublishedSections();
    const refreshTimer = setInterval(loadPublishedSections, 10000);
    return () => {
      cancelled = true;
      clearInterval(refreshTimer);
    };
  }, [request]);

  const format2 = (n) => String(n).padStart(2, '0');
  const handlePressCard = (topic) => {
    const isLocked = Boolean(topic.isLocked || topic.isPremium);
    if (isLocked && !isPro) {
      Alert.alert(
        '👑 PRO Topic Locked',
        `"${topic.title}" is reserved for BYTALK PRO members. Subscribe to unlock unlimited access to all topics, AI speaking practice, and direct calling!`,
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Get PRO', onPress: () => onPressGetPro && onPressGetPro() },
        ]
      );
      return;
    }
    setSelectedTopic(topic);
  };

  const sections = React.useMemo(() => {
    if (dynamicCards && dynamicCards.length > 0) {
      const active = dynamicCards.filter((c) => c.published !== false);
      if (active.length > 0) {
        return [{ id: 'dynamic-cards', title: 'General', topics: active.sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0)) }];
      }
    }
    return publishedSections || [
      { id: 'general', title: 'General', topics: GENERAL_TOPICS },
      { id: 'interview', title: 'Interview', topics: INTERVIEW_TOPICS },
    ];
  }, [dynamicCards, publishedSections]);

  const displaySections = React.useMemo(() => {
    const topicsByCategory = new Map();
    sections.forEach((section) => {
      (section.topics || []).forEach((topic) => {
        const title = topic.category || section.title || 'General';
        if (!topicsByCategory.has(title)) topicsByCategory.set(title, []);
        topicsByCategory.get(title).push(topic);
      });
    });
    return Array.from(topicsByCategory, ([title, sectionTopics]) => ({
      id: `${title.toLowerCase().replace(/\s+/g, '-')}`,
      title,
      topics: sectionTopics,
    }));
  }, [sections]);

  const activeSection = displaySections.find((section) => section.id === selectedSectionId) || displaySections[0];
  const selectPracticeMode = (mode) => {
    if (!selectedTopic) return;
    const topic = selectedTopic;
    setSelectedTopic(null);
    onSelectTopic(topic, mode);
  };

  return (
    <View style={styles.screenContainer}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={["#8B5CF6"]} />}
      >
        {/* Top Header with History Button */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingTop: 10, paddingBottom: 6 }}>
          <View style={styles.creditBadge}>
            <Ionicons name={isPro ? 'infinite' : 'sparkles'} size={14} color={isPro ? '#047857' : '#7C3AED'} />
            <Text style={[styles.creditBadgeText, isPro && styles.proCreditBadgeText]}>
              {isPro ? 'Unlimited AI practice' : `${freeCreditsRemaining} AI credits left`}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onPressHistory}
            style={styles.historyButton}
            hitSlop={{ top: 15, bottom: 15, left: 15, right: 15 }}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="View Practice History"
          >
            <Text style={styles.historyButtonText}>History</Text>
          </TouchableOpacity>
        </View>

        {displaySections.length > 0 && (
          <View style={styles.sectionTabs} accessibilityRole="tablist">
            {displaySections.map((section) => {
              const isSelected = activeSection?.id === section.id;
              return (
                <TouchableOpacity
                  key={section.id}
                  onPress={() => setSelectedSectionId(section.id)}
                  style={[styles.sectionTab, isSelected && styles.sectionTabSelected]}
                  activeOpacity={0.8}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: isSelected }}
                >
                  <Text style={[styles.sectionTabText, isSelected && styles.sectionTabTextSelected]}>
                    {section.title}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {activeSection && (
          <View style={styles.cardsGrid}>
            {activeSection.topics.map((topic) => {
              const levelBars = topic.bars || (topic.level === 'Hard' ? 3 : topic.level === 'Medium' ? 2 : 1);
              const isLocked = Boolean(topic.isLocked || topic.isPremium || activeSection?.title?.toLowerCase() === 'interview');
              return (
                <TouchableOpacity
                  key={topic.id}
                  onPress={() => handlePressCard(topic)}
                  style={styles.cardItem}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={`Practice ${topic.title}`}
                >
                  {/* Crown / Lock Badge floating on top center border */}
                  {isLocked && (
                    <View style={[styles.crownBadgeFloating, topic.isLocked && { backgroundColor: '#FEF3C7', borderColor: '#F59E0B' }]}>
                      <Text style={styles.crownBadgeEmoji}>{topic.isLocked ? '🔒' : '👑'}</Text>
                    </View>
                  )}

                  {/* Top Row: Signal Level Bars + Text */}
                  <View style={styles.cardTopRow}>
                    <View style={styles.levelSignalContainer}>
                      <View style={styles.signalBarGroup}>
                        <View style={[styles.signalBar, levelBars >= 1 && styles.signalBarFilled]} />
                        <View style={[styles.signalBar, levelBars >= 2 && styles.signalBarFilled]} />
                        <View style={[styles.signalBar, levelBars >= 3 && styles.signalBarFilled]} />
                      </View>
                      <Text style={styles.levelText}>{topic.level}</Text>
                    </View>
                  </View>

                  {/* Graphic Illustration with soft pastel background pill */}
                  <View style={[styles.graphicArea, { backgroundColor: topic.bgColor || '#F8FAFC' }]}>
                    {topic.imageUrl ? (
                      <Image
                        source={{ uri: topic.imageUrl.startsWith('http') ? topic.imageUrl : `${apiBaseUrl}${topic.imageUrl}` }}
                        style={styles.cardUploadedImage}
                        resizeMode="cover"
                      />
                    ) : (
                      <CardIllustration type={topic.graphic} color={topic.color} icon={topic.icon} />
                    )}
                  </View>

                  {/* Card Title Box: Fixed height for uniform alignment */}
                  <View style={styles.cardTitleBox}>
                    <Text style={styles.cardTitleText} numberOfLines={2}>
                      {topic.title}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* Bottom padding to leave room for the floating banner */}
        <View style={{ height: 110 }} />
      </ScrollView>

      <Modal
        visible={Boolean(selectedTopic)}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedTopic(null)}
      >
        <View style={styles.practiceOptionsOverlay}>
          <View style={styles.practiceOptionsCard}>
            {selectedTopic && (
              <>
                <View style={styles.practiceOptionsHeader}>
                  <View style={[styles.practiceOptionsTopicIcon, { backgroundColor: selectedTopic.bgColor }]}>
                    <Ionicons name={selectedTopic.icon} size={23} color={selectedTopic.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.practiceOptionsEyebrow}>PRACTICE TOPIC</Text>
                    <Text style={styles.practiceOptionsTitle} numberOfLines={2}>{selectedTopic.title}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setSelectedTopic(null)}
                    style={styles.practiceOptionsClose}
                    accessibilityRole="button"
                    accessibilityLabel="Close practice options"
                  >
                    <Ionicons name="close" size={20} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.practiceOptionsSubtitle}>How would you like to practice?</Text>

                <TouchableOpacity
                  onPress={() => selectPracticeMode('call')}
                  style={styles.practiceChoiceCard}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Find a learner to call"
                >
                  <View style={[styles.practiceChoiceIcon, styles.practiceChoiceCallIcon]}>
                    <Ionicons name="call" size={20} color="#059669" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.practiceChoiceTitle}>Call a learner</Text>
                    <Text style={styles.practiceChoiceDescription}>Find someone online to talk about this topic.</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => selectPracticeMode('chat')}
                  style={styles.practiceChoiceCard}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Find a learner to chat with"
                >
                  <View style={[styles.practiceChoiceIcon, styles.practiceChoiceChatIcon]}>
                    <Ionicons name="chatbubble-ellipses" size={20} color="#2563EB" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.practiceChoiceTitle}>Chat with a learner</Text>
                    <Text style={styles.practiceChoiceDescription}>Match with a person who shares this practice topic.</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => selectPracticeMode('ai')}
                  style={styles.practiceChoiceCard}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel="Practice this topic with AI"
                >
                  <View style={[styles.practiceChoiceIcon, styles.practiceChoiceAiIcon]}>
                    <Ionicons name="sparkles" size={20} color="#7C3AED" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.practiceChoiceTitle}>Practice with AI</Text>
                    <Text style={styles.practiceChoiceDescription}>Start an AI conversation about this topic.</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color="#94A3B8" />
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setSelectedTopic(null)}
                  style={styles.practiceOptionsCancel}
                  accessibilityRole="button"
                  accessibilityLabel="Cancel practice selection"
                >
                  <Text style={styles.practiceOptionsCancelText}>Cancel</Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </View>
      </Modal>

      {/* Floating Bottom Festive Offer Banner */}
      <View style={styles.floatingBannerWrapper}>
        <TouchableOpacity
          onPress={onPressGetPro}
          activeOpacity={0.92}
          style={styles.bannerTouchArea}
          accessibilityRole="button"
          accessibilityLabel="Open Festive Limited Time Sale"
        >
          <LinearGradient
            colors={isPro ? ['#064E3B', '#047857', '#059669'] : ['#070B34', '#151C60', '#251B5A']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.festiveBannerGradient}
          >
            {isPro ? (
              <View style={styles.proBannerRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <Text style={{ fontSize: 22 }}>👑</Text>
                  <View>
                    <Text style={{ fontSize: 13.5, fontWeight: '800', color: '#FDE047' }}>PRO ACTIVE MEMBER</Text>
                    <Text style={{ fontSize: 11, color: '#E2E8F0', marginTop: 1 }}>Unlimited AI & HD Video Practice Active</Text>
                  </View>
                </View>
                <View style={[styles.bannerArrowCircle, { backgroundColor: '#FDE047' }]}>
                  <Ionicons name="sparkles" size={13} color="#0D1038" />
                </View>
              </View>
            ) : (
              <>
                {/* Left: Text & Arrow Icon */}
                <View style={styles.bannerLeftSection}>
                  <Text style={styles.bannerMainTitle} numberOfLines={1}>
                    Festive Limited T...
                  </Text>
                  <View style={styles.bannerArrowCircle}>
                    <Ionicons name="arrow-forward" size={13} color="#0D1038" />
                  </View>
                </View>

                {/* Right: "Offer ends in" + Countdown Clock */}
                <View style={styles.bannerRightSection}>
                  {/* Red Tag */}
                  <View style={styles.offerEndsTag}>
                    <Text style={styles.offerEndsTagText}>Offer ends in</Text>
                  </View>

                  {/* Countdown Digits Box */}
                  <View style={styles.countdownBox}>
                    <View style={styles.timeDigitCol}>
                      <Text style={styles.timeDigit}>{format2(timeLeft.hours)}</Text>
                      <Text style={styles.timeLabel}>Hrs</Text>
                    </View>
                    <Text style={styles.timeColon}>:</Text>
                    <View style={styles.timeDigitCol}>
                      <Text style={styles.timeDigit}>{format2(timeLeft.minutes)}</Text>
                      <Text style={styles.timeLabel}>Mins</Text>
                    </View>
                    <Text style={styles.timeColon}>:</Text>
                    <View style={styles.timeDigitCol}>
                      <Text style={styles.timeDigit}>{format2(timeLeft.seconds)}</Text>
                      <Text style={styles.timeLabel}>Secs</Text>
                    </View>
                  </View>
                </View>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screenContainer: {
    flex: 1,
    backgroundColor: '#FAF9FE',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  robotAvatarContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 4,
  },
  robotGradientCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  robotFaceOuter: {
    width: 26,
    height: 22,
    borderRadius: 7,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    borderWidth: 1,
    borderColor: '#38BDF8',
  },
  robotHeadset: {
    position: 'absolute',
    top: -5,
  },
  robotFaceScreen: {
    flexDirection: 'row',
    gap: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  robotEye: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#38BDF8',
  },
  robotSmileLine: {
    width: 8,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#38BDF8',
    marginTop: 2,
  },
  titleText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#1A1D2E',
    letterSpacing: 0.6,
  },
  historyButton: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  historyButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#94A3B8',
  },
  creditBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: '#F3EFFF',
  },
  creditBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6D28D9',
  },
  proCreditBadgeText: {
    color: '#047857',
  },
  practiceOptionsOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
  },
  practiceOptionsCard: {
    width: '100%',
    maxWidth: 430,
    padding: 20,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    elevation: 12,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
  },
  practiceOptionsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 18,
  },
  practiceOptionsTopicIcon: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  practiceOptionsEyebrow: {
    color: '#94A3B8',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  practiceOptionsTitle: {
    color: '#172033',
    fontSize: 17,
    fontWeight: '800',
    marginTop: 3,
  },
  practiceOptionsClose: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  practiceOptionsSubtitle: {
    color: '#475569',
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 12,
  },
  practiceChoiceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 13,
    marginBottom: 10,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E8ECF3',
    backgroundColor: '#FFFFFF',
  },
  practiceChoiceIcon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  practiceChoiceCallIcon: {
    backgroundColor: '#ECFDF5',
  },
  practiceChoiceChatIcon: {
    backgroundColor: '#EFF6FF',
  },
  practiceChoiceAiIcon: {
    backgroundColor: '#F5F3FF',
  },
  practiceChoiceTitle: {
    color: '#172033',
    fontSize: 14,
    fontWeight: '800',
  },
  practiceChoiceDescription: {
    color: '#64748B',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },
  practiceOptionsCancel: {
    alignItems: 'center',
    paddingVertical: 11,
  },
  practiceOptionsCancelText: {
    color: '#64748B',
    fontSize: 13,
    fontWeight: '700',
  },
  sectionTabs: {
    flexDirection: 'row',
    marginTop: 14,
    padding: 4,
    borderRadius: 14,
    backgroundColor: '#F1F0F8',
  },
  sectionTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 11,
    borderRadius: 11,
  },
  sectionTabSelected: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#5843E8',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 5,
    elevation: 2,
  },
  sectionTabText: {
    color: '#64748B',
    fontSize: 14,
    fontWeight: '700',
  },
  sectionTabTextSelected: {
    color: '#5B43D6',
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 22,
    paddingTop: 10,
  },
  cardItem: {
    width: '48%',
    height: 198,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingTop: 16,
    paddingHorizontal: 10,
    paddingBottom: 12,
    borderWidth: 1,
    borderColor: '#ECEBF5',
    shadowColor: '#5843E8',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
    position: 'relative',
    justifyContent: 'space-between',
  },
  crownBadgeFloating: {
    position: 'absolute',
    top: -12,
    alignSelf: 'center',
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#FFFDF0',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    elevation: 4,
    shadowColor: '#F59E0B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
  },
  crownBadgeEmoji: {
    fontSize: 13,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    marginBottom: 4,
  },
  levelSignalContainer: {
    alignItems: 'flex-start',
    gap: 2,
  },
  signalBarGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  signalBar: {
    width: 9,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E2E8F0',
  },
  signalBarFilled: {
    backgroundColor: '#38BDF8',
  },
  levelText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#94A3B8',
  },
  graphicArea: {
    height: 82,
    width: '100%',
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginVertical: 4,
  },
  cardUploadedImage: {
    width: '100%',
    height: '100%',
  },
  illustrationBox: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  chatGlowBackdrop: {
    position: 'absolute',
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(139, 92, 246, 0.08)',
  },
  chattingScene: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    width: '100%',
    gap: 8,
  },
  chatFigureCol: {
    alignItems: 'center',
  },
  avatarHead: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginBottom: 2,
  },
  avatarBody: {
    width: 18,
    height: 16,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  tableCenterCol: {
    alignItems: 'center',
    marginBottom: 1,
  },
  chatBubblePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2.5,
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 8,
    marginBottom: 3,
    shadowColor: '#8B5CF6',
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 1,
  },
  chatDot1: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#FFFFFF',
  },
  chatDot2: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#FFFFFF',
  },
  chatDot3: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#FFFFFF',
  },
  tableMugRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 1,
  },
  miniCoffeeMug: {
    width: 5,
    height: 6,
    borderRadius: 1.5,
  },
  tableTopSurface: {
    width: 34,
    height: 4,
    backgroundColor: '#CBD5E1',
    borderRadius: 2,
  },
  tablePedestal: {
    width: 3.5,
    height: 8,
    backgroundColor: '#94A3B8',
  },
  tableBaseFoot: {
    width: 14,
    height: 2,
    backgroundColor: '#64748B',
    borderRadius: 1,
  },
  morningSunDisc: {
    position: 'absolute',
    top: 6,
    right: 18,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#FDE047',
    opacity: 0.8,
  },
  walkingBackdrop: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    position: 'absolute',
    bottom: 6,
    opacity: 0.35,
    gap: 3,
  },
  cityBuilding: {
    backgroundColor: '#64748B',
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
  },
  greeneryRow: {
    position: 'absolute',
    bottom: 6,
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  greenBush: {
    backgroundColor: '#10B981',
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    opacity: 0.6,
  },
  walkingFigureCenter: {
    alignItems: 'center',
    zIndex: 2,
  },
  blackboardFrame: {
    width: 56,
    height: 38,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#059669',
    backgroundColor: '#064E3B',
    padding: 3,
    justifyContent: 'space-between',
    shadowColor: '#059669',
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
  boardChalkHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  boardAbcText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#E2E8F0',
    letterSpacing: 1,
  },
  boardChalkDivider: {
    height: 1.5,
    width: '90%',
    backgroundColor: '#34D399',
    borderRadius: 1,
    alignSelf: 'center',
  },
  boardLowerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  chalkMiniLine: {
    width: 18,
    height: 2,
    backgroundColor: '#6EE7B7',
    borderRadius: 1,
  },
  boardEaselStand: {
    width: 44,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  easelLegLeft: {
    width: 2.5,
    height: 6,
    backgroundColor: '#94A3B8',
    transform: [{ rotate: '15deg' }],
  },
  easelLegRight: {
    width: 2.5,
    height: 6,
    backgroundColor: '#94A3B8',
    transform: [{ rotate: '-15deg' }],
  },
  childBackdropSparkle: {
    position: 'absolute',
    top: 6,
    left: 18,
    opacity: 0.7,
  },
  childScene: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  childAvatarWrap: {
    alignItems: 'center',
  },
  childShirt: {
    width: 16,
    height: 8,
    backgroundColor: '#F59E0B',
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
    marginTop: -2,
  },
  balloonCol: {
    marginLeft: 6,
    marginBottom: 8,
    alignItems: 'center',
  },
  balloonBody: {
    width: 22,
    height: 26,
    borderRadius: 11,
    backgroundColor: '#EF4444',
    position: 'relative',
    shadowColor: '#EF4444',
    shadowOpacity: 0.3,
    shadowRadius: 3,
    elevation: 2,
  },
  balloonGloss: {
    position: 'absolute',
    top: 3,
    left: 4,
    width: 5,
    height: 8,
    borderRadius: 3,
    backgroundColor: 'rgba(255, 255, 255, 0.5)',
  },
  balloonKnot: {
    width: 3,
    height: 2,
    backgroundColor: '#DC2626',
    borderBottomLeftRadius: 1,
    borderBottomRightRadius: 1,
  },
  balloonStringCurve: {
    width: 1,
    height: 10,
    backgroundColor: '#B91C1C',
  },
  badgeCenterWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flightTrailArc: {
    position: 'absolute',
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#93C5FD',
    borderStyle: 'dashed',
    opacity: 0.5,
  },
  airplaneBadgeCorner: {
    position: 'absolute',
    top: -8,
    right: -12,
    transform: [{ rotate: '42deg' }],
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 1.5,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  soundwavesBackdrop: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    opacity: 0.45,
  },
  soundwaveBar: {
    width: 2.5,
    borderRadius: 1.5,
  },
  musicBadgeCorner: {
    position: 'absolute',
    top: -8,
    right: -10,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 1.5,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  checkBadgeCorner: {
    position: 'absolute',
    bottom: -4,
    right: -8,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 1,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  trendBadgeCorner: {
    position: 'absolute',
    top: -8,
    right: -10,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 1,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  starBadgeCorner: {
    position: 'absolute',
    top: -6,
    right: -8,
    backgroundColor: '#FFFFFF',
    borderRadius: 9,
    padding: 1,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  sparkleBadgeCorner: {
    position: 'absolute',
    top: -8,
    right: -10,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    padding: 1,
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 1,
  },
  cardTitleBox: {
    height: 42,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  cardTitleText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1A1D2E',
    textAlign: 'center',
    lineHeight: 18,
  },
  floatingBannerWrapper: {
    position: 'absolute',
    bottom: 8,
    left: 12,
    right: 12,
  },
  bannerTouchArea: {
    borderRadius: 16,
    overflow: 'hidden',
    shadowColor: '#070B34',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  festiveBannerGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
  },
  proBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    paddingHorizontal: 16,
  },
  bannerLeftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    paddingRight: 6,
  },
  bannerMainTitle: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
    fontStyle: 'italic',
  },
  bannerArrowCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerRightSection: {
    alignItems: 'center',
    position: 'relative',
  },
  offerEndsTag: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
    position: 'absolute',
    top: -8,
    zIndex: 10,
  },
  offerEndsTagText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  countdownBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#EAB308',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    gap: 3,
  },
  timeDigitCol: {
    alignItems: 'center',
    minWidth: 18,
  },
  timeDigit: {
    fontSize: 14,
    fontWeight: '900',
    color: '#FFFFFF',
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  timeLabel: {
    fontSize: 7.5,
    fontWeight: '600',
    color: '#CBD5E1',
    marginTop: -2,
  },
  timeColon: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 6,
  },
});
