import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'

const SONGS = [
  { id: 'amapiano', label: 'Egyptian Amapiano', file: '/songs/artbybigvee-egytian-amapiano-427026.mp3' },
  { id: 'hiphop',   label: 'Hip-Hop Beat',      file: '/songs/bombinsound-hip-hop-hip-hop-beat-547254.mp3' },
  { id: 'techno',   label: 'Techno',             file: '/songs/monume-techno-519209.mp3' },
  { id: 'lofi',     label: 'Chill Lo-Fi',        file: '/songs/zephiramusic-chill-lofi-585360.mp3' },
]

const INVALID_EXTENSION_MESSAGE = "Please upload the JSON file from TikTok's data export."
const INVALID_JSON_MESSAGE = "This doesn't look like a valid JSON file. Make sure you selected the JSON format when requesting your TikTok data."
const NO_HISTORY_MESSAGE = "We couldn't find a watch history in that export. Make sure you selected the JSON format from TikTok's data export."

const SCENE_COUNT = 20

function BrandMark() {
  return (
    <div className="brand-lockup" aria-label="TikTok Wrapped">
      <span className="brand-mark" aria-hidden="true"><i /><b /></span>
      <span className="brand-name">tiktok <em>wrapped</em></span>
    </div>
  )
}

function PrivacyIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="inline-icon">
      <path d="M12 3.7 19 6v5.3c0 4.4-2.6 7.6-7 9-4.4-1.4-7-4.6-7-9V6l7-2.3Z" />
      <path d="m8.9 12 2 2 4.4-4.4" />
    </svg>
  )
}

function ArrowIcon({ direction = 'right' }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={`button-icon ${direction === 'left' ? 'arrow-left' : ''}`}>
      <path d="M5 12h13M13 6l6 6-6 6" />
    </svg>
  )
}

function parseTikTokExport(data) {
  // Watch history
  const watchList = data?.['Your Activity']?.['Watch History']?.VideoList
  if (!Array.isArray(watchList) || !watchList.length) throw new Error(NO_HISTORY_MESSAGE)

  const normalized = []
  let skipped = 0
  watchList.forEach((entry) => {
    if (!entry || typeof entry !== 'object') { skipped += 1; return }
    const rawDate = entry.Date ?? entry.date
    const parsedDate = rawDate ? new Date(String(rawDate)) : null
    if (!parsedDate || Number.isNaN(parsedDate.getTime())) { skipped += 1; return }
    const rawAuthor = entry.Author ?? entry.UserName ?? entry.Username ?? entry.author
    const author = typeof rawAuthor === 'string' ? rawAuthor.trim() : ''
    const rawLink = entry.Link ?? entry['Video landing page link'] ?? entry['Video Landing Page Link']
    normalized.push({
      date: parsedDate,
      dayKey: parsedDate.toISOString().slice(0, 10),
      hour: parsedDate.getUTCHours(),
      author,
      link: typeof rawLink === 'string' ? rawLink.trim() : '',
    })
  })
  if (!normalized.length) throw new Error(NO_HISTORY_MESSAGE)

  // Comments: data["Comment"]["Comments"]["CommentsList"] — fields: date, comment
  const rawComments = data?.['Comment']?.['Comments']?.['CommentsList'] ?? []
  const comments = Array.isArray(rawComments) ? rawComments.map((c) => ({
    date: c.date ? new Date(c.date) : null,
    text: c.comment ?? '',
  })).filter((c) => c.date && !isNaN(c.date)) : []

  // Likes: data["Likes and Favorites"]["Like List"]["ItemFavoriteList"] — fields: date, link
  const rawLikes = data?.['Likes and Favorites']?.['Like List']?.['ItemFavoriteList'] ?? []
  const likes = Array.isArray(rawLikes) ? rawLikes.map((l) => ({
    date: l.date ? new Date(l.date) : null,
  })).filter((l) => l.date && !isNaN(l.date)) : []

  // Saves: data["Likes and Favorites"]["Favorite Videos"]["FavoriteVideoList"] — fields: Date, Link
  const rawSaves = data?.['Likes and Favorites']?.['Favorite Videos']?.['FavoriteVideoList'] ?? []
  const saveCount = Array.isArray(rawSaves) ? rawSaves.length : 0

  // Searches: data["Your Activity"]["Searches"]["SearchList"] — fields: Date, SearchTerm
  const rawSearches = data?.['Your Activity']?.['Searches']?.['SearchList'] ?? []
  const searches = Array.isArray(rawSearches) ? rawSearches.map((s) => ({
    date: s.Date ? new Date(s.Date) : null,
    term: s.SearchTerm ?? '',
  })).filter((s) => s.date && !isNaN(s.date) && s.term) : []

  // Shares: data["Your Activity"]["Share History"]["ShareHistoryList"] — fields: Date, Link, Method
  const rawShares = data?.['Your Activity']?.['Share History']?.['ShareHistoryList'] ?? []
  const shareCount = Array.isArray(rawShares) ? rawShares.length : 0

  // Reposts: data["Your Activity"]["Reposts"]["RepostList"] — fields: Date, Link
  const rawReposts = data?.['Your Activity']?.['Reposts']?.['RepostList'] ?? []
  const repostCount = Array.isArray(rawReposts) ? rawReposts.length : 0

  // Lives watched: data["TikTok Live"]["Watch Live History"]["WatchLiveMap"] — object keyed by video id
  const rawLives = data?.['TikTok Live']?.['Watch Live History']?.['WatchLiveMap'] ?? {}
  const livesCount = rawLives && typeof rawLives === 'object' ? Object.keys(rawLives).length : 0

  // Blocked: data["Profile And Settings"]["Block List"]["BlockList"]
  const rawBlocked = data?.['Profile And Settings']?.['Block List']?.['BlockList'] ?? []
  const blockedCount = Array.isArray(rawBlocked) ? rawBlocked.length : 0

  // DMs: data["Direct Message"]["Direct Messages"]["ChatHistory"] — object keyed by "Chat History with <user>:"
  // Each value is an array of { Date, From, Content }
  const chatHistory = data?.['Direct Message']?.['Direct Messages']?.['ChatHistory'] ?? {}
  const dmContacts = new Map()
  const ownUsername = data?.['Profile And Settings']?.['Profile Info']?.['ProfileMap']?.userName ?? ''
  Object.entries(chatHistory).forEach(([key, messages]) => {
    if (!Array.isArray(messages) || !messages.length) return
    // key format: "Chat History with <username>:"
    const match = key.match(/Chat History with (.+):$/)
    const contact = match?.[1]?.trim() ?? key
    if (!contact || contact === ownUsername) return
    dmContacts.set(contact, messages.length)
  })

  // Hashtags
  const rawHashtags = data?.['Your Activity']?.['Hashtag']?.['HashtagList'] ?? []
  const hashtags = Array.isArray(rawHashtags) ? rawHashtags.map((h) => h.HashtagName).filter(Boolean) : []

  // New follows this year (Following list has dates)
  const rawFollowing = data?.['Profile And Settings']?.['Following']?.['Following'] ?? []
  const newFollows = Array.isArray(rawFollowing)
    ? rawFollowing.map((f) => ({ date: f.Date ? new Date(f.Date) : null, username: f.UserName ?? '' }))
        .filter((f) => f.date && !isNaN(f.date) && f.username)
    : []

  // Favourite collections
  const rawCollections = data?.['Likes and Favorites']?.['Favorite Collection']?.['FavoriteCollectionList'] ?? []
  const collections = Array.isArray(rawCollections) ? rawCollections.map((c) => c.FavoriteCollection).filter(Boolean) : []

  // Posts
  const rawPosts = data?.['Post']?.['Posts']?.['VideoList'] ?? []
  const posts = Array.isArray(rawPosts) ? rawPosts.map((p) => ({
    date: p.Date ? new Date(p.Date) : null,
    title: p.Title ?? '',
    likes: parseInt(p.Likes ?? '0', 10) || 0,
    sound: p.Sound ?? '',
  })).filter((p) => p.date && !isNaN(p.date)) : []

  // Profile
  const profileMap = data?.['Profile And Settings']?.['Profile Info']?.['ProfileMap'] ?? {}
  const profileBio = profileMap.bioDescription ?? ''
  const profileInterests = data?.['Profile And Settings']?.['Settings']?.['SettingsMap']?.['Interests'] ?? ''
  const displayName = profileMap.displayName ?? ''
  const userName = profileMap.userName ?? ''
  const followerCount = parseInt(profileMap.followerCount ?? '0', 10) || 0
  const followingCount = parseInt(profileMap.followingCount ?? '0', 10) || 0

  console.info(`[TikTok Wrapped] Parsed ${normalized.length} watch entries, skipped ${skipped}`)
  return {
    entries: normalized, skipped,
    comments, likes, searches, dmContacts,
    saveCount, shareCount, repostCount, blockedCount, livesCount,
    profileBio, profileInterests, displayName, userName, followerCount, followingCount,
    hashtags, newFollows, collections, posts,
    rawChatHistory: chatHistory,
  }
}

function analyzeData(extracted) {
  const { entries, comments, likes, searches, dmContacts, saveCount, shareCount, repostCount, blockedCount, livesCount, profileBio, profileInterests, hashtags, newFollows, collections, posts, rawChatHistory, userName } = extracted

  // --- watch history base stats ---
  const dayCounts = new Map()
  const hourCounts = Array.from({ length: 24 }, () => 0)
  const creatorCounts = new Map()
  let longestSessionMs = 0
  let sessionStart = null
  let sessionEnd = null
  let currentSessionStart = null
  let currentSessionEnd = null

  const sorted = [...entries].sort((a, b) => a.date - b.date)

  sorted.forEach((entry, i) => {
    dayCounts.set(entry.dayKey, (dayCounts.get(entry.dayKey) || 0) + 1)
    hourCounts[entry.hour] += 1
    if (entry.author) creatorCounts.set(entry.author, (creatorCounts.get(entry.author) || 0) + 1)

    // session detection: gap > 30 min = new session
    if (i === 0) { currentSessionStart = entry.date; currentSessionEnd = entry.date }
    else {
      const gap = entry.date - sorted[i - 1].date
      if (gap <= 30 * 60 * 1000) {
        currentSessionEnd = entry.date
      } else {
        const dur = currentSessionEnd - currentSessionStart
        if (dur > longestSessionMs) { longestSessionMs = dur; sessionStart = currentSessionStart; sessionEnd = currentSessionEnd }
        currentSessionStart = entry.date; currentSessionEnd = entry.date
      }
    }
  })
  // final session
  if (currentSessionStart) {
    const dur = currentSessionEnd - currentSessionStart
    if (dur > longestSessionMs) { longestSessionMs = dur; sessionStart = currentSessionStart; sessionEnd = currentSessionEnd }
  }

  const mostActive = [...dayCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]
  const sortedDays = [...dayCounts.keys()].sort()
  let longestStreak = sortedDays.length ? 1 : 0
  let currentStreak = sortedDays.length ? 1 : 0
  for (let i = 1; i < sortedDays.length; i++) {
    const prev = new Date(`${sortedDays[i - 1]}T00:00:00Z`).getTime()
    const curr = new Date(`${sortedDays[i]}T00:00:00Z`).getTime()
    if (curr - prev === 86400000) { currentStreak++; longestStreak = Math.max(longestStreak, currentStreak) }
    else currentStreak = 1
  }

  const maxHour = Math.max(...hourCounts, 1)
  const topCreators = [...creatorCounts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 5).map(([name, count]) => ({ name, count }))

  // total time estimate: avg ~30s per video
  const totalSeconds = entries.length * 30
  const totalHours = Math.floor(totalSeconds / 3600)
  const totalMins = Math.floor((totalSeconds % 3600) / 60)

  // scrolling rank
  const scrollRank = entries.length > 5000 ? 'Chronically Online' : entries.length > 2000 ? 'Dedicated Scroller' : entries.length > 800 ? 'Casual Viewer' : 'Occasional Lurker'

  // late night: videos watched between midnight and 4am
  const lateNightEntries = entries.filter((e) => e.hour >= 0 && e.hour < 4)
  const lateNightByDay = new Map()
  lateNightEntries.forEach((e) => lateNightByDay.set(e.dayKey, (lateNightByDay.get(e.dayKey) || 0) + 1))
  const latestLateNight = lateNightEntries.length
    ? lateNightEntries.reduce((latest, e) => e.date > latest.date ? e : latest, lateNightEntries[0])
    : null

  // top search
  const searchCounts = new Map()
  searches.forEach((s) => searchCounts.set(s.term, (searchCounts.get(s.term) || 0) + 1))
  const topSearch = [...searchCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null

  // top 3 most contacted + relationship heuristic for #1
  const dmEntries = [...dmContacts.entries()].sort((a, b) => b[1] - a[1])
  const mostContacted = dmEntries.slice(0, 3).map(([name, count]) => ({ name, count }))

  // relationship heuristic: look at message content of top contact
  const topContactRelationship = (() => {
    if (!mostContacted.length) return null
    const topName = mostContacted[0].name
    const chatKey = Object.keys(extracted.rawChatHistory ?? {}).find((k) => k.includes(topName))
    const msgs = extracted.rawChatHistory?.[chatKey] ?? []
    const allContent = msgs.map((m) => (m.Content ?? '').toLowerCase()).join(' ')
    const total = msgs.length
    const sent = msgs.filter((m) => m.From === extracted.userName).length
    const ratio = total > 0 ? sent / total : 0.5
    const loveWords = ['baby', 'babe', 'love', 'miss you', 'i love', 'my heart', 'darling', 'sweetheart', 'boo', 'honey']
    const friendWords = ['lol', 'bro', 'bruh', 'fam', 'dude', 'omg', 'ngl', 'sis', 'bestie']
    const loveScore = loveWords.filter((w) => allContent.includes(w)).length
    const friendScore = friendWords.filter((w) => allContent.includes(w)).length
    if (loveScore >= 2) return ratio > 0.4 && ratio < 0.65 ? 'your person 💕' : 'someone special 💘'
    if (loveScore === 1) return 'close to your heart 🌹'
    if (friendScore >= 3) return 'your ride or die 🤝'
    if (total > 5000) return 'basically attached 📱'
    if (total > 1000) return 'a good friend 👋'
    return 'someone you talk to'
  })()

  // new follows this year
  const thisYear = new Date().getUTCFullYear()
  const newFollowsThisYear = newFollows.filter((f) => f.date.getUTCFullYear() === thisYear)
  const recentFollows = newFollowsThisYear.slice(0, 5).map((f) => f.username)

  // top hashtags, collections, best post
  const topHashtags = hashtags.slice(0, 6)
  const topCollections = collections.slice(0, 6)
  const bestPost = posts.length ? posts.reduce((best, p) => p.likes > best.likes ? p : best, posts[0]) : null

  // favourite emoji/word from comments
  const emojiRegex = /\p{Emoji_Presentation}/gu
  const wordRegex = /\b[a-zA-Z]{3,}\b/g
  const emojiCounts = new Map()
  const wordCounts = new Map()
  comments.forEach((c) => {
    const emojis = c.text.match(emojiRegex) ?? []
    emojis.forEach((e) => emojiCounts.set(e, (emojiCounts.get(e) || 0) + 1))
    const words = c.text.toLowerCase().match(wordRegex) ?? []
    const stopwords = new Set(['the','and','for','that','this','with','you','are','was','not','but','have','from','they','will','what','your','just','been','more','also','into','than','then','its','our','out','can','all','get','has','had','him','his','her','she','him','who','one','how','did','its','let','now','see','too','use','way','may','say','each','which','their','there','when','make','like','time','know','take','come','could','would','should','about','after','before','other','some','them','these','those','over','such','even','most','only','very','well','back','good','much','also','here','just','same','tell','does','made','want','need','feel','think','look','going','really','still','never','always','every','little','something','because','people','right','first','last','long','great','little','own','place','year','live','every','come','give','most','us','an','in','on','at','to','of','a','is','it','be','do','if','or','as','by','we','no','so','up','my','me','he','am','go','an','at'])
    words.filter((w) => !stopwords.has(w)).forEach((w) => wordCounts.set(w, (wordCounts.get(w) || 0) + 1))
  })
  const topEmoji = [...emojiCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  const topWord = [...wordCounts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null

  // tiktok type: use real interests from settings first, fall back to search/creator inference
  const interestsList = profileInterests ? profileInterests.split('|').map((s) => s.trim()) : []
  let tiktokType = 'The Wanderer 🌀'
  if (interestsList.length) {
    const primary = interestsList[0]
    const typeMap = {
      'Fitness & Health': 'FitTok Devotee 💪',
      'Motivation & Advice': 'Mindset Grinder 🔥',
      'Life Hacks': 'Life Hacker 🧠',
      'Science & Education': 'EduTok Scholar 📚',
      'DIY': 'DIY Creator 🔨',
      'Anime & Comics': 'Anime Arc ⚡',
      'Auto & Vehicle': 'Car Enthusiast 🚗',
      'Comedy': 'ComedyTok Addict 😂',
      'Food & Drink': 'FoodTok Fanatic 🍜',
      'Beauty & Style': 'BeautyTok Enthusiast 💄',
      'Music': 'MusicTok Head 🎵',
      'Gaming': 'GamingTok Resident 🎮',
      'Dance': 'DanceTok Regular 🕺',
    }
    tiktokType = typeMap[primary] ?? `${primary} Enjoyer ✨`
  } else {
    const allText = (topCreators.map((c) => c.name).join(' ') + ' ' + searches.map((s) => s.term).join(' ')).toLowerCase()
    if (allText.includes('cook') || allText.includes('food')) tiktokType = 'FoodTok Fanatic 🍜'
    else if (allText.includes('gym') || allText.includes('fitness')) tiktokType = 'FitTok Devotee 💪'
    else if (allText.includes('dance') || allText.includes('choreo')) tiktokType = 'DanceTok Regular 🕺'
    else if (allText.includes('comedy') || allText.includes('funny')) tiktokType = 'ComedyTok Addict 😂'
    else if (entries.length > 3000) tiktokType = 'The Chronically Online 📱'
  }

  // daily rhythm: which part of day is most active
  const morning = hourCounts.slice(5, 12).reduce((a, b) => a + b, 0)
  const afternoon = hourCounts.slice(12, 17).reduce((a, b) => a + b, 0)
  const evening = hourCounts.slice(17, 22).reduce((a, b) => a + b, 0)
  const night = hourCounts.slice(22, 24).reduce((a, b) => a + b, 0) + hourCounts.slice(0, 5).reduce((a, b) => a + b, 0)
  const rhythmParts = [
    { label: 'Morning Bird 🌅', value: morning },
    { label: 'Afternoon Scroller ☀️', value: afternoon },
    { label: 'Evening Unwinder 🌆', value: evening },
    { label: 'Night Owl 🦉', value: night },
  ]
  const dailyRhythm = rhythmParts.reduce((best, p) => p.value > best.value ? p : best, rhythmParts[0]).label

  // interests over time: top creator per quarter
  const quarterMap = new Map()
  entries.forEach((e) => {
    if (!e.author) return
    const q = `${e.date.getUTCFullYear()}-Q${Math.floor(e.date.getUTCMonth() / 3) + 1}`
    if (!quarterMap.has(q)) quarterMap.set(q, new Map())
    const qm = quarterMap.get(q)
    qm.set(e.author, (qm.get(e.author) || 0) + 1)
  })
  const interestsByQuarter = [...quarterMap.entries()].sort().map(([quarter, cm]) => {
    const top = [...cm.entries()].sort((a, b) => b[1] - a[1])[0]
    return { quarter, creator: top?.[0] ?? '—', count: top?.[1] ?? 0 }
  })

  // favourite account (most watched)
  const favouriteAccount = topCreators[0] ?? null
  // top account (most consistent across time)
  const topAccount = topCreators[1] ?? topCreators[0] ?? null

  return {
    total: entries.length, totalHours, totalMins,
    scrollRank,
    mostActiveDay: mostActive?.[0] || sortedDays[0],
    mostActiveCount: mostActive?.[1] || 0,
    longestStreak,
    firstDate: sorted[0].date,
    lastDate: sorted[sorted.length - 1].date,
    hourly: hourCounts.map((count, hour) => ({ hour, count, percentage: (count / maxHour) * 100 })),
    topCreators,
    longestSessionMs, sessionStart, sessionEnd,
    lateNightCount: lateNightEntries.length, latestLateNight,
    commentCount: comments.length, likeCount: likes.length,
    topSearch, mostContacted, topContactRelationship,
    saveCount, shareCount, repostCount, blockedCount, livesCount,
    tiktokType, topEmoji, topWord,
    favouriteAccount, topAccount,
    dailyRhythm, interestsByQuarter,
    profileInterests,
    newFollowsThisYear: newFollowsThisYear.length, recentFollows,
    topHashtags, topCollections, bestPost,
  }
}

function useCountUp(target, duration = 1000) {
  const [value, setValue] = useState(0)
  const frameRef = useRef(null)
  useEffect(() => {
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reducedMotion) { setValue(target); return undefined }
    const startedAt = performance.now()
    const tick = (now) => {
      const progress = Math.min((now - startedAt) / duration, 1)
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(Math.round(target * eased))
      if (progress < 1) frameRef.current = requestAnimationFrame(tick)
    }
    frameRef.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frameRef.current)
  }, [target, duration])
  return value
}

function formatLongDate(date) {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(date)
}
function formatCompactDate(date) {
  return new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}
function formatDay(dateKey) { return formatLongDate(new Date(`${dateKey}T00:00:00Z`)) }
function formatHour(hour) { const suffix = hour >= 12 ? 'PM' : 'AM'; const v = hour % 12 || 12; return `${v}${suffix}` }
function formatDuration(ms) {
  const h = Math.floor(ms / 3600000)
  const m = Math.floor((ms % 3600000) / 60000)
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

function MusicPlayer({ beat }) {
  const audioRef = useRef(null)
  const [selected, setSelected] = useState(SONGS[0].id)
  const [on, setOn] = useState(true)
  const [open, setOpen] = useState(false)

  // sync beat pulses with a subtle volume swell when scene changes
  useEffect(() => {
    const audio = audioRef.current
    if (!audio || !on) return
    audio.volume = 0.18
    const ramp = setInterval(() => {
      if (audio.volume < 0.32) audio.volume = Math.min(0.32, audio.volume + 0.02)
      else clearInterval(ramp)
    }, 40)
    return () => clearInterval(ramp)
  }, [beat, on])

  // swap track when selection changes
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    const song = SONGS.find((s) => s.id === selected)
    if (!song) return
    const wasPlaying = !audio.paused
    audio.src = song.file
    audio.load()
    if (wasPlaying || on) { audio.play().catch(() => {}) }
  }, [selected])

  // play / pause
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    if (on) {
      if (!audio.src) {
        const song = SONGS.find((s) => s.id === selected)
        audio.src = song.file
        audio.load()
      }
      audio.play().catch(() => {})
    } else {
      audio.pause()
    }
  }, [on])

  const currentLabel = SONGS.find((s) => s.id === selected)?.label ?? ''

  return (
    <div className="music-player">
      <audio ref={audioRef} loop preload="none" />
      <button
        type="button"
        className={`music-toggle ${on ? 'is-playing' : ''}`}
        onClick={() => setOpen((v) => !v)}
        aria-label="Music controls"
      >
        <span className="music-bars" aria-hidden="true">
          <span /><span /><span /><span />
        </span>
        <span className="music-label">{on ? currentLabel : 'Music off'}</span>
      </button>
      {open && (
        <div className="music-menu">
          <button
            type="button"
            className={`music-option ${!on ? 'is-selected' : ''}`}
            onClick={() => { setOn(false); setOpen(false) }}
          >
            Off
          </button>
          {SONGS.map((song) => (
            <button
              key={song.id}
              type="button"
              className={`music-option ${on && selected === song.id ? 'is-selected' : ''}`}
              onClick={() => { setSelected(song.id); setOn(true); setOpen(false) }}
            >
              {song.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}


function ClearButton({ onClick, subtle = false }) {
  return (
    <button type="button" className={`clear-button ${subtle ? 'clear-button-subtle' : ''}`} onClick={onClick}>
      <span className="clear-dot" aria-hidden="true" />
      Clear data
    </button>
  )
}

function TopBar({ onClear, progress = null, beat = 0 }) {
  return (
    <header className="top-bar">
      <BrandMark />
      {progress !== null ? (
        <div className="progress-wrap" aria-label={`Story progress: ${progress + 1} of ${SCENE_COUNT}`}>
          <span className="progress-label">your year, one beat at a time</span>
          <div className="progress-dots">
            {Array.from({ length: SCENE_COUNT }).map((_, index) => (
              <span key={index} className={`progress-dot ${index <= progress ? 'is-active' : ''}`} />
            ))}
          </div>
        </div>
      ) : (
        <div className="top-note"><PrivacyIcon /> browser-only</div>
      )}
      <div className="top-bar-right">
        <MusicPlayer beat={beat} />
        <ClearButton onClick={onClear} subtle />
      </div>
    </header>
  )
}

function Aurora() {
  return (
    <div className="aurora" aria-hidden="true">
      <span className="aurora-cyan" />
      <span className="aurora-pink" />
      <span className="aurora-orbit" />
    </div>
  )
}

function PrivacyBanner() {
  return (
    <div className="privacy-banner">
      <span className="privacy-badge"><PrivacyIcon /></span>
      <span><strong>All processing happens locally in your browser.</strong> Your data never leaves this device.</span>
    </div>
  )
}

function UploadIcon() {
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true">
      <path d="M24 31V8m0 0-8 8m8-8 8 8" />
      <path d="M8 27v9a4 4 0 0 0 4 4h24a4 4 0 0 0 4-4v-9" />
    </svg>
  )
}

function WelcomeScreen({ onStart, onClear }) {
  return (
    <main className="screen welcome-screen">
      <Aurora />
      <TopBar onClear={onClear} />
      <div className="welcome-layout">
        <section className="welcome-copy">
          <p className="eyebrow"><span className="eyebrow-line" /> 2026, in your own scroll</p>
          <h1>Hey, your year on TikTok <span>is ready.</span></h1>
          <p className="welcome-lede">A little story about the videos that found you, the days you kept coming back, and all the time you made for your feed.</p>
          <button type="button" className="primary-button" onClick={onStart}>
            Let&apos;s go <ArrowIcon />
          </button>
          <PrivacyBanner />
        </section>
        <aside className="welcome-art" aria-label="A preview of your year">
          <div className="art-ring art-ring-one" />
          <div className="art-ring art-ring-two" />
          <div className="year-ticket">
            <div className="ticket-top"><span>YOUR YEAR</span><span>01 / {SCENE_COUNT}</span></div>
            <div className="ticket-number">∞</div>
            <div className="ticket-caption">little moments<br />you kept in motion</div>
            <div className="ticket-scribble" aria-hidden="true" />
          </div>
          <div className="floating-sticker sticker-one">your<br /><strong>scroll</strong></div>
          <div className="floating-sticker sticker-two">made<br />personal</div>
        </aside>
      </div>
      <div className="page-footer"><span>Made for your eyes only</span><span>Scroll less. Remember more.</span></div>
    </main>
  )
}

function UploadScreen({ onClear, onFiles, error, isParsing, parsedNote }) {
  const inputRef = useRef(null)
  const [isDragging, setIsDragging] = useState(false)
  const handleDrop = (event) => { event.preventDefault(); setIsDragging(false); onFiles(event.dataTransfer.files) }
  return (
    <main className="screen upload-screen">
      <Aurora />
      <TopBar onClear={onClear} />
      <div className="upload-layout">
        <div className="upload-intro">
          <p className="eyebrow"><span className="eyebrow-line" /> first, bring your data home</p>
          <h1>Ready when<br /><span>you are.</span></h1>
          <p className="upload-lede">Choose the JSON file from your TikTok data export. We&apos;ll turn it into a story, right here in your browser.</p>
          <div className="upload-details">
            <div><span className="detail-number">01</span><span>JSON only</span></div>
            <div><span className="detail-number">02</span><span>Nothing uploads</span></div>
            <div><span className="detail-number">03</span><span>Results stay in memory</span></div>
          </div>
        </div>
        <div className="upload-panel">
          <div
            className={`drop-zone ${isDragging ? 'is-dragging' : ''} ${isParsing ? 'is-parsing' : ''}`}
            onDrop={handleDrop}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
            onDragLeave={() => setIsDragging(false)}
            onClick={() => !isParsing && inputRef.current?.click()}
            role="button" tabIndex={isParsing ? -1 : 0}
            onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !isParsing) inputRef.current?.click() }}
            aria-label="Upload your TikTok JSON export"
          >
            <input ref={inputRef} type="file" accept=".json,application/json" hidden onChange={(e) => onFiles(e.target.files)} />
            {isParsing ? (
              <div className="parsing-state">
                <div className="loader-orbit"><span /><span /><span /></div>
                <strong>Reading your year...</strong>
                <span>Everything is staying right here.</span>
              </div>
            ) : (
              <>
                <div className="upload-icon"><UploadIcon /></div>
                <strong>Drop your TikTok JSON here</strong>
                <span>or click to choose a file</span>
                <span className="drop-helper">We never send it anywhere.</span>
              </>
            )}
          </div>
          {error && <div className="upload-error" role="alert"><span>!</span>{error}</div>}
          {parsedNote && <p className="parse-note">{parsedNote}</p>}
          <p className="upload-footnote"><PrivacyIcon /> Your file is read as text and analyzed locally. It is not saved.</p>
        </div>
      </div>
      <div className="page-footer"><span>Drop it in. We&apos;ll take it from here.</span><span>Private by design</span></div>
    </main>
  )
}

function SceneShell({ children, kicker, title, description }) {
  return (
    <div className="scene-enter">
      <p className="scene-kicker">{kicker} <span className="scene-kicker-line" /></p>
      <h1 className="scene-title">{title}</h1>
      {description && <p className="scene-description">{description}</p>}
      {children}
    </div>
  )
}

function CountNumber({ value, suffix = '' }) {
  const count = useCountUp(value)
  return <span className="count-number">{count.toLocaleString()}<small>{suffix}</small></span>
}

function SceneTotal({ stats }) {
  return (
    <SceneShell kicker="the big picture" title={<>You watched<br /><span className="cyan-text">a lot of TikTok.</span></>} description="Every tap, loop, and ‘just one more’ added up to this.">
      <div className="hero-stat-wrap">
        <CountNumber value={stats.total} suffix=" videos" />
        <div className="stat-underlining" aria-hidden="true" />
      </div>
      <p className="scene-footnote">That&apos;s your year in motion.</p>
    </SceneShell>
  )
}

function SceneTotalTime({ stats }) {
  return (
    <SceneShell kicker="time well spent?" title={<>You gave TikTok<br /><span className="pink-text">{stats.totalHours} hours.</span></>} description="Based on an average of 30 seconds per video — your time, accounted for.">
      <div className="hero-stat-wrap">
        <CountNumber value={stats.totalHours} suffix="h" />
        <div className="stat-underlining" aria-hidden="true" />
      </div>
      <p className="scene-footnote">That&apos;s {stats.totalMins} extra minutes on top.</p>
    </SceneShell>
  )
}

function SceneScrollRank({ stats }) {
  return (
    <SceneShell kicker="your scrolling rank" title={<>You are officially<br /><span className="cyan-text">ranked.</span></>} description="Based on how many videos you watched this year, here's where you land.">
      <div className="rank-card">
        <div className="rank-badge">{stats.scrollRank}</div>
        <div className="rank-total">{stats.total.toLocaleString()} videos watched</div>
      </div>
    </SceneShell>
  )
}

function SceneActiveDay({ stats }) {
  return (
    <SceneShell kicker="your main character day" title={<>You really showed up<br /><span className="pink-text">on this day.</span></>} description="Your most active day was a full-on appointment with your feed.">
      <div className="active-day-card">
        <div className="active-day-date">{formatDay(stats.mostActiveDay)}</div>
        <div className="active-day-count"><CountNumber value={stats.mostActiveCount} suffix=" videos" /></div>
        <div className="active-day-stripes" aria-hidden="true"><span /><span /><span /><span /></div>
      </div>
    </SceneShell>
  )
}

function SceneLongestSession({ stats }) {
  const dur = formatDuration(stats.longestSessionMs)
  return (
    <SceneShell kicker="the longest sit-down" title={<>You sat down and<br /><span className="cyan-text">didn&apos;t move.</span></>} description="Your longest uninterrupted scrolling session of the year.">
      <div className="hero-stat-wrap">
        <span className="count-number" style={{ fontSize: 'clamp(4rem, 10vw, 10rem)' }}>{dur}<small></small></span>
        <div className="stat-underlining" aria-hidden="true" />
      </div>
      {stats.sessionStart && <p className="scene-footnote">{formatCompactDate(stats.sessionStart)} — {formatCompactDate(stats.sessionEnd)}</p>}
    </SceneShell>
  )
}

function SceneStreak({ stats }) {
  return (
    <SceneShell kicker="the keep-going award" title={<>You found your<br /><span className="cyan-text">rhythm.</span></>} description="On your longest run, you and TikTok didn't miss a day.">
      <div className="streak-stat">
        <CountNumber value={stats.longestStreak} suffix=" days" />
        <div className="pulse-ring" aria-hidden="true" />
      </div>
      <p className="streak-tag">in a row <span>↗</span></p>
    </SceneShell>
  )
}

function SceneLateNight({ stats }) {
  return (
    <SceneShell kicker="the midnight confession" title={<>You were up<br /><span className="pink-text">way too late.</span></>} description="Videos watched between midnight and 4am. No judgement.">
      <div className="hero-stat-wrap">
        <CountNumber value={stats.lateNightCount} suffix=" videos" />
        <div className="stat-underlining" aria-hidden="true" />
      </div>
      {stats.latestLateNight && (
        <p className="scene-footnote">Latest late-night scroll: {formatCompactDate(stats.latestLateNight.date)} at {formatHour(stats.latestLateNight.hour)}</p>
      )}
    </SceneShell>
  )
}

function SceneComments({ stats }) {
  return (
    <SceneShell kicker="your voice in the feed" title={<>You had<br /><span className="cyan-text">things to say.</span></>} description="Comments and replies you left across TikTok this year.">
      <div className="hero-stat-wrap">
        <CountNumber value={stats.commentCount} suffix=" comments" />
        <div className="stat-underlining" aria-hidden="true" />
      </div>
      <p className="scene-footnote">{stats.commentCount > 0 ? 'You showed up in the comments.' : 'Mostly a silent watcher this year.'}</p>
    </SceneShell>
  )
}

function SceneLikes({ stats }) {
  return (
    <SceneShell kicker="the heart button" title={<>You liked<br /><span className="pink-text">a lot of videos.</span></>} description="Every double-tap and heart you handed out this year.">
      <div className="hero-stat-wrap">
        <CountNumber value={stats.likeCount} suffix=" likes" />
        <div className="stat-underlining" aria-hidden="true" />
      </div>
      <p className="scene-footnote">{stats.likeCount > 0 ? 'Generous with the love.' : 'You kept your likes to yourself.'}</p>
    </SceneShell>
  )
}

function SceneTopSearch({ stats }) {
  return (
    <SceneShell kicker="what you were looking for" title={<>Your top search<br /><span className="cyan-text">says a lot.</span></>} description="The thing you typed into TikTok search more than anything else.">
      {stats.topSearch ? (
        <div className="search-card">
          <span className="search-icon">🔍</span>
          <span className="search-term">{stats.topSearch}</span>
        </div>
      ) : (
        <div className="empty-creators"><div className="empty-spark">✦</div><span>No search history found in your export.</span></div>
      )}
    </SceneShell>
  )
}

function SceneMostContacted({ stats }) {
  return (
    <SceneShell kicker="your tiktok besties" title={<>You kept sliding<br /><span className="pink-text">into their DMs.</span></>} description="The people you messaged most on TikTok this year.">
      {stats.mostContacted.length ? (
        <div className="creator-list" style={{ marginTop: '50px' }}>
          {stats.mostContacted.map((person, index) => (
            <div key={person.name} className="creator-row" style={{ '--row-delay': `${index * 120}ms` }}>
              <span className="creator-rank">0{index + 1}</span>
              <span className="creator-name">{person.name}</span>
              <span className="creator-count">{person.count.toLocaleString()} <small>msgs</small></span>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-creators"><div className="empty-spark">✦</div><span>No DM history found in your export.</span></div>
      )}
    </SceneShell>
  )
}

function SceneEngagement({ stats }) {
  const items = [
    { label: 'Saves', value: stats.saveCount, color: 'var(--cyan)' },
    { label: 'Shares', value: stats.shareCount, color: 'var(--pink)' },
    { label: 'Reposts', value: stats.repostCount, color: 'var(--lime)' },
    { label: 'Lives Watched', value: stats.livesCount, color: '#ff9b3e' },
  ]
  return (
    <SceneShell kicker="the full picture" title={<>Beyond the<br /><span className="pink-text">scroll.</span></>} description="Saves, shares, reposts, and lives — the rest of your TikTok year.">
      <div className="engagement-grid">
        {items.map((item) => (
          <div key={item.label} className="engagement-item">
            <strong style={{ color: item.color }}>{item.value.toLocaleString()}</strong>
            <span>{item.label}</span>
          </div>
        ))}
      </div>
    </SceneShell>
  )
}

function SceneTikTokType({ stats }) {
  const interests = stats.profileInterests ? stats.profileInterests.split('|').map((s) => s.trim()) : []
  return (
    <SceneShell kicker="your tiktok personality" title={<>We figured out<br /><span className="cyan-text">your type.</span></>} description="Based on your TikTok interests settings, here's your category.">
      <div className="rank-card">
        <div className="rank-badge" style={{ fontSize: 'clamp(1.2rem, 2.8vw, 2rem)' }}>{stats.tiktokType}</div>
        {interests.length > 1 && (
          <div className="interests-list">
            {interests.map((i) => <span key={i} className="interest-tag">{i}</span>)}
          </div>
        )}
      </div>
    </SceneShell>
  )
}

function SceneFavouriteEmoji({ stats }) {
  return (
    <SceneShell kicker="your signature move" title={<>You have a<br /><span className="pink-text">favourite word.</span></>} description="The emoji and word you used most in your comments this year.">
      <div className="emoji-row">
        {stats.topEmoji ? (
          <div className="emoji-card">
            <span className="big-emoji">{stats.topEmoji}</span>
            <span className="emoji-label">favourite emoji</span>
          </div>
        ) : null}
        {stats.topWord ? (
          <div className="emoji-card">
            <span className="big-word">{stats.topWord}</span>
            <span className="emoji-label">favourite word</span>
          </div>
        ) : null}
        {!stats.topEmoji && !stats.topWord && (
          <div className="empty-creators"><div className="empty-spark">✦</div><span>No comment data found in your export.</span></div>
        )}
      </div>
    </SceneShell>
  )
}

function SceneFavouriteAccount({ stats }) {
  if (!stats.favouriteAccount) {
    return (
      <SceneShell kicker="favourite account" title={<>Your export kept<br /><span className="pink-text">this a secret.</span></>} description="No creator data was found in your export.">
        <div className="empty-creators"><div className="empty-spark">✦</div><span>mystery creators, memorable scrolls</span></div>
      </SceneShell>
    )
  }
  return (
    <SceneShell kicker="your favourite account" title={<>One creator<br /><span className="pink-text">owned your feed.</span></>} description="The account you watched more than anyone else this year.">
      <div className="creator-list" style={{ marginTop: '50px' }}>
        {stats.topCreators.slice(0, 3).map((creator, index) => (
          <div key={creator.name} className="creator-row" style={{ '--row-delay': `${index * 120}ms` }}>
            <span className="creator-rank">0{index + 1}</span>
            <span className="creator-name">{creator.name}</span>
            <span className="creator-count">{creator.count.toLocaleString()} <small>videos</small></span>
          </div>
        ))}
      </div>
    </SceneShell>
  )
}

function SceneNewFollows({ stats }) {
  return (
    <SceneShell kicker="new connections" title={<>You followed<br /><span className="cyan-text">{stats.newFollowsThisYear} people.</span></>} description="New accounts you connected with this year.">
      {stats.recentFollows.length ? (
        <div className="creator-list" style={{ marginTop: '50px' }}>
          {stats.recentFollows.map((username, index) => (
            <div key={username} className="creator-row" style={{ '--row-delay': `${index * 100}ms` }}>
              <span className="creator-rank">0{index + 1}</span>
              <span className="creator-name">@{username}</span>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-creators"><div className="empty-spark">✦</div><span>No new follows found for this year.</span></div>
      )}
    </SceneShell>
  )
}

function SceneHashtags({ stats }) {
  return (
    <SceneShell kicker="your hashtag era" title={<>You rode these<br /><span className="pink-text">trends.</span></>} description="The hashtags you used and engaged with this year.">
      {stats.topHashtags.length ? (
        <div className="interests-list" style={{ marginTop: '56px' }}>
          {stats.topHashtags.map((tag) => (
            <span key={tag} className="interest-tag" style={{ borderColor: 'rgba(254,44,85,0.4)', fontSize: '12px', padding: '8px 16px' }}>#{tag}</span>
          ))}
        </div>
      ) : (
        <div className="empty-creators"><div className="empty-spark">✦</div><span>No hashtag data found in your export.</span></div>
      )}
    </SceneShell>
  )
}

function SceneCollections({ stats }) {
  return (
    <SceneShell kicker="your saved worlds" title={<>You built<br /><span className="cyan-text">collections.</span></>} description="The video collections you curated and kept this year.">
      {stats.topCollections.length ? (
        <div className="interests-list" style={{ marginTop: '56px' }}>
          {stats.topCollections.map((col) => (
            <span key={col} className="interest-tag" style={{ fontSize: '12px', padding: '8px 16px' }}>{col}</span>
          ))}
        </div>
      ) : (
        <div className="empty-creators"><div className="empty-spark">✦</div><span>No collections found in your export.</span></div>
      )}
    </SceneShell>
  )
}

function ScenePosts({ stats }) {
  return (
    <SceneShell kicker="you were a creator too" title={<>You posted<br /><span className="pink-text">this year.</span></>} description="Your most liked post from your TikTok this year.">
      {stats.bestPost ? (
        <div className="active-day-card" style={{ marginTop: '56px' }}>
          <div className="active-day-date" style={{ fontSize: 'clamp(1rem, 2vw, 1.5rem)' }}>{stats.bestPost.title || 'Untitled post'}</div>
          <div className="active-day-count"><CountNumber value={stats.bestPost.likes} suffix=" likes" /></div>
          {stats.bestPost.sound && <p className="scene-footnote" style={{ marginTop: '12px' }}>🎵 {stats.bestPost.sound}</p>}
          <div className="active-day-stripes" aria-hidden="true"><span /><span /><span /><span /></div>
        </div>
      ) : (
        <div className="empty-creators"><div className="empty-spark">✦</div><span>No posts found in your export.</span></div>
      )}
    </SceneShell>
  )
}

function SceneInterests({ stats }) {
  return (
    <SceneShell kicker="interests over time" title={<>Your obsessions<br /><span className="pink-text">shifted.</span></>} description="The creator you watched most each quarter of the year.">
      {stats.interestsByQuarter.length ? (
        <div className="creator-list" style={{ marginTop: '50px' }}>
          {stats.interestsByQuarter.map((item, index) => (
            <div key={item.quarter} className="creator-row" style={{ '--row-delay': `${index * 100}ms` }}>
              <span className="creator-rank">{item.quarter}</span>
              <span className="creator-name">{item.creator}</span>
              <span className="creator-count">{item.count} <small>videos</small></span>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty-creators"><div className="empty-spark">✦</div><span>Not enough data to show quarterly interests.</span></div>
      )}
    </SceneShell>
  )
}

function SceneHours({ stats }) {
  const peak = stats.hourly.reduce((best, item) => item.count > best.count ? item : best, stats.hourly[0])
  return (
    <SceneShell kicker="your scroll o'clock" title={<>You came alive<br /><span className="pink-text">around {formatHour(peak.hour)}.</span></>} description="Here's when the feed was most likely to find you.">
      <div className="hour-chart" aria-label="Hourly watch distribution">
        <div className="bars">
          {stats.hourly.map((item) => (
            <div key={item.hour} className={`bar-wrap ${item.hour === peak.hour ? 'is-peak' : ''}`} style={{ '--bar-height': `${Math.max(item.percentage, item.count ? 7 : 2)}%`, '--bar-delay': `${item.hour * 24}ms` }}>
              <div className="hour-bar" title={`${formatHour(item.hour)}: ${item.count} videos`} />
            </div>
          ))}
        </div>
        <div className="chart-axis"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>12am</span></div>
      </div>
      <p className="chart-caption"><span className="caption-dot" /> Peak scroll: {formatHour(peak.hour)}</p>
    </SceneShell>
  )
}

function SceneBookends({ stats }) {
  return (
    <SceneShell kicker="the bookends" title={<>From first scroll<br /><span className="cyan-text">to last.</span></>} description="Two tiny timestamps that held the whole story together.">
      <div className="bookends">
        <div className="bookend bookend-first"><span className="bookend-label">you began</span><strong>{formatCompactDate(stats.firstDate)}</strong><span className="bookend-mark" /></div>
        <div className="bookend-divider" aria-hidden="true"><span /><span /><span /></div>
        <div className="bookend bookend-last"><span className="bookend-label">you last watched</span><strong>{formatCompactDate(stats.lastDate)}</strong><span className="bookend-mark" /></div>
      </div>
    </SceneShell>
  )
}

function StoryScene({ sceneIndex, stats }) {
  const scenes = [
    <SceneTotal stats={stats} />,
    <SceneTotalTime stats={stats} />,
    <SceneScrollRank stats={stats} />,
    <SceneActiveDay stats={stats} />,
    <SceneLongestSession stats={stats} />,
    <SceneStreak stats={stats} />,
    <SceneLateNight stats={stats} />,
    <SceneComments stats={stats} />,
    <SceneLikes stats={stats} />,
    <SceneTopSearch stats={stats} />,
    <SceneMostContacted stats={stats} />,
    <SceneEngagement stats={stats} />,
    <SceneTikTokType stats={stats} />,
    <SceneFavouriteEmoji stats={stats} />,
    <SceneFavouriteAccount stats={stats} />,
    <SceneNewFollows stats={stats} />,
    <SceneHashtags stats={stats} />,
    <SceneCollections stats={stats} />,
    <SceneInterests stats={stats} />,
    <SceneBookends stats={stats} />,
  ]
  return scenes[sceneIndex] ?? scenes[0]
}

function SummaryScreen({ stats, onStartOver, onClear }) {
  const cardRef = useRef(null)

  const handleDownload = async () => {
    const { default: html2canvas } = await import('html2canvas')
    const canvas = await html2canvas(cardRef.current, { backgroundColor: '#08080a', scale: 2, useCORS: true })
    const link = document.createElement('a')
    link.download = 'tiktok-wrapped.png'
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  const topPerson = stats.mostContacted[0]

  return (
    <main className="screen summary-screen">
      <Aurora />
      <TopBar onClear={onClear} />
      <div className="summary-layout">
        <div className="summary-heading">
          <p className="eyebrow"><span className="eyebrow-line" /> that&apos;s a wrap</p>
          <h1>Your year,<br /><span>kept forever.</span></h1>
          <p>Well, almost. Your data is still only in this browser. This little recap disappears when you clear it.</p>
        </div>
        <div className="summary-card" ref={cardRef}>
          <div className="summary-card-top"><span>TIKTOK WRAPPED</span><span>YOUR STORY</span></div>
          <div className="summary-card-title">A year in<br /><em>motion.</em></div>
          <div className="summary-grid">
            <div><strong>{stats.total.toLocaleString()}</strong><span>videos watched</span></div>
            <div><strong>{stats.totalHours}h</strong><span>total time</span></div>
            <div><strong>{stats.longestStreak}</strong><span>day streak</span></div>
            <div><strong>{stats.likeCount.toLocaleString()}</strong><span>likes given</span></div>
            <div><strong>{stats.commentCount.toLocaleString()}</strong><span>comments left</span></div>
            <div><strong>{stats.favouriteAccount?.name || '—'}</strong><span>top creator</span></div>
          </div>
          {topPerson && (
            <div className="summary-bestie">
              <span className="summary-bestie-label">most messaged</span>
              <span className="summary-bestie-name">{topPerson.name}</span>
              {stats.topContactRelationship && (
                <span className="summary-bestie-rel">{stats.topContactRelationship}</span>
              )}
            </div>
          )}
          <div className="summary-card-bottom"><span>{formatCompactDate(stats.firstDate)}</span><span className="summary-dash" /><span>{formatCompactDate(stats.lastDate)}</span></div>
        </div>
      </div>
      <div className="summary-actions">
        <button type="button" className="primary-button" onClick={handleDownload}>↓ Download card</button>
        <button type="button" className="primary-button" onClick={onStartOver} style={{ background: 'var(--pink)', color: 'var(--ink)' }}>Start over <ArrowIcon /></button>
        <button type="button" className="text-button" onClick={onClear}>Clear data and leave <span>↗</span></button>
      </div>
      <div className="page-footer"><span>Thanks for the memories.</span><span>Nothing was uploaded.</span></div>
    </main>
  )
}

function StoryScreen({ stats, sceneIndex, onNext, onBack, onClear, parsedNote }) {
  const isLast = sceneIndex === SCENE_COUNT - 1
  return (
    <main className="screen story-screen">
      <Aurora />
      <TopBar onClear={onClear} progress={sceneIndex} beat={sceneIndex} />
      <div className="story-layout">
        <div className="story-side-note"><span>SCROLL<br />MEMORY<br />NO. {String(sceneIndex + 1).padStart(2, '0')}</span></div>
        <section className="story-stage" aria-live="polite">
          <StoryScene key={sceneIndex} sceneIndex={sceneIndex} stats={stats} />
        </section>
        <div className="story-controls">
          <button type="button" className="next-button" onClick={onNext}>{isLast ? 'See your recap' : 'Next'} <ArrowIcon /></button>
          {sceneIndex > 0 && <button type="button" className="back-button" onClick={onBack}><ArrowIcon direction="left" /> Back</button>}
          {parsedNote && <p className="parse-note story-parse-note">{parsedNote}</p>}
        </div>
      </div>
    </main>
  )
}

function App() {
  const [screen, setScreen] = useState('welcome')
  const [stats, setStats] = useState(null)
  const [error, setError] = useState('')
  const [isParsing, setIsParsing] = useState(false)
  const [parsedNote, setParsedNote] = useState('')
  const [currentScene, setCurrentScene] = useState(0)

  const clearAll = () => { setScreen('welcome'); setStats(null); setError(''); setIsParsing(false); setParsedNote(''); setCurrentScene(0) }
  const startOver = () => { setScreen('upload'); setStats(null); setError(''); setParsedNote(''); setCurrentScene(0) }

  const handleFiles = (fileList) => {
    const file = fileList?.[0]
    if (!file) return
    setError(''); setParsedNote('')
    if (!file.name.toLowerCase().endsWith('.json')) { setError(INVALID_EXTENSION_MESSAGE); return }
    setIsParsing(true)
    const reader = new FileReader()
    reader.onload = () => {
      window.setTimeout(() => {
        try {
          const parsed = JSON.parse(String(reader.result))
          const extracted = parseTikTokExport(parsed)
          setStats(analyzeData(extracted))
          setParsedNote(`Parsed ${extracted.entries.length} entries, skipped ${extracted.skipped} entries.`)
          setIsParsing(false)
          setScreen('story')
        } catch (parseError) {
          console.error('[TikTok Wrapped] Parse error:', parseError)
          setIsParsing(false)
          if (parseError?.message === NO_HISTORY_MESSAGE) {
            setError(NO_HISTORY_MESSAGE)
          } else {
            setError(`${INVALID_JSON_MESSAGE} (${parseError?.message ?? 'unknown error'})`)
          }
        }
      }, 420)
    }
    reader.onerror = () => { setIsParsing(false); setError(INVALID_JSON_MESSAGE) }
    reader.readAsText(file)
  }

  useEffect(() => { if (screen === 'story') setCurrentScene(0) }, [screen])

  if (screen === 'welcome') return <WelcomeScreen onStart={() => setScreen('upload')} onClear={clearAll} />
  if (screen === 'upload') return <UploadScreen onClear={clearAll} onFiles={handleFiles} error={error} isParsing={isParsing} parsedNote={parsedNote} />
  if (screen === 'summary') return <SummaryScreen stats={stats} onStartOver={startOver} onClear={clearAll} />
  return (
    <StoryScreen
      stats={stats}
      sceneIndex={currentScene}
      onNext={() => { if (currentScene >= SCENE_COUNT - 1) setScreen('summary'); else setCurrentScene((v) => v + 1) }}
      onBack={() => setCurrentScene((v) => Math.max(0, v - 1))}
      onClear={clearAll}
      parsedNote={parsedNote}
    />
  )
}

// No network calls allowed in this file.
createRoot(document.getElementById('root')).render(<App />)

