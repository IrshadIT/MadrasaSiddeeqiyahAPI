import api from './api';
import type {
  IslamicAiAnswer,
  IslamicAiQuestionRequest,
  IslamicCurriculumModule,
  IslamicQuizResponse,
} from '../types/islamicAi';

export const FALLBACK_CURRICULUM: IslamicCurriculumModule[] = [
  {
    id: 'quran-tafsir',
    title: 'Quran & Tafsir Foundations',
    arabicTitle: 'الْقُرْآنُ وَالتَّفْسِير',
    category: 'Quran',
    level: 'Beginner',
    duration: 'Self-Paced · 6 Lessons',
    summary: 'Understand Surah Al-Fatihah, Ayat al-Kursi, and the 3 Quls with clear word-by-word meaning and classical Tafsir context.',
    keyPoints: [
      'Themes of Surah Al-Fatihah as a daily dialogue with Allah',
      'Tawhid and Divine Sovereignty in Ayat al-Kursi (2:255)',
      'Seeking protection through Al-Ikhlas, Al-Falaq, and An-Nas',
    ],
    sampleScript: {
      arabic: 'إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ',
      transliteration: "Iyyaka na'budu wa iyyaka nasta'in",
      translation: 'You alone we worship, and You alone we ask for help.',
      reference: 'Surah Al-Fatihah (1:5)',
    },
    citations: ['Quran 1:1-7', 'Quran 2:255', 'Tafsir Ibn Kathir'],
  },
  {
    id: 'tajweed-makharij',
    title: 'Tajweed & Makharij Mastery',
    arabicTitle: 'عِلْمُ التَّجْوِيدِ وَالْمَخَارِج',
    category: 'Tajweed',
    level: 'Beginner',
    duration: '8 Guided Drills',
    summary: 'Master Arabic articulation points (Makharij), Noon Sakinah rules (Izhar, Idgham, Iqlab, Ikhfa), Qalqalah, and Madd.',
    keyPoints: [
      '17 classical articulation points across Throat, Tongue & Lips',
      'Noon Sakinah & Tanween: Izhar, Idgham, Iqlab, Ikhfa',
      'Qalqalah echoing bounce on ق ط ب ج د',
    ],
    sampleScript: {
      arabic: 'وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا',
      transliteration: "Wa rattilil-Qur'ana tartila",
      translation: 'And recite the Quran with measured recitation.',
      reference: 'Surah Al-Muzzammil (73:4)',
    },
    citations: ['Quran 73:4', 'Al-Jazariyyah'],
  },
  {
    id: 'salah-fiqh',
    title: 'Wudu, Salah & Pillars of Islam',
    arabicTitle: 'الْفِقْهُ وَالصَّلَاة',
    category: 'Fiqh & Salah',
    level: 'Beginner',
    duration: '5 Practical Guides',
    summary: 'Step-by-step mastery of Wudu Faraid, the 5 daily prayers, Rakaat counts, Zakat, and Sawm.',
    keyPoints: [
      '4 Faraid of Wudu & complete Sunnah sequence',
      'Daily 5 prayers breakdown (Fajr, Zuhr, Asr, Maghrib, Isha)',
      'Five Pillars of Islam & Six Articles of Iman',
    ],
    sampleScript: {
      arabic: 'وَأَقِمِ الصَّلَاةَ لِذِكْرِي',
      transliteration: 'Wa aqimis-salata lidhikri',
      translation: 'And establish prayer for My remembrance.',
      reference: 'Surah Ta-Ha (20:14)',
    },
    citations: ['Quran 20:14', 'Quran 5:6', 'Sahih al-Bukhari 8'],
  },
];

export const islamicAiService = {
  askQuestion: async (payload: IslamicAiQuestionRequest): Promise<IslamicAiAnswer> => {
    const { data } = await api.post<IslamicAiAnswer>('/IslamicAi/ask', payload);
    return data;
  },

  getCurriculum: async (): Promise<IslamicCurriculumModule[]> => {
    const { data } = await api.get<IslamicCurriculumModule[]>('/IslamicAi/curriculum');
    return data;
  },

  generateQuiz: async (topic: string, level: string, count = 3): Promise<IslamicQuizResponse> => {
    const { data } = await api.post<IslamicQuizResponse>('/IslamicAi/quiz', {
      topic,
      level,
      count,
    });
    return data;
  },
};
