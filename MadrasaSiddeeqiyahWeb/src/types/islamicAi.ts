export interface IslamicAiTurn {
  role: 'user' | 'assistant';
  content: string;
}

export interface IslamicAiQuestionRequest {
  question: string;
  topic?: string;
  level?: 'Beginner' | 'Intermediate' | 'Scholar';
  history?: IslamicAiTurn[];
}

export interface IslamicAiScriptBlock {
  arabic: string;
  transliteration: string;
  translation: string;
  reference: string;
}

export interface IslamicAiAnswer {
  answer: string;
  topic: string;
  level: string;
  providerMode: string;
  usedExternalAi: boolean;
  safetyFiltered: boolean;
  scriptBlock?: IslamicAiScriptBlock | null;
  citations: string[];
  studyTips: string[];
  followUpSuggestions: string[];
  disclaimer: string;
}

export interface IslamicCurriculumModule {
  id: string;
  title: string;
  arabicTitle: string;
  category: string;
  level: string;
  duration: string;
  summary: string;
  keyPoints: string[];
  sampleScript: IslamicAiScriptBlock;
  citations: string[];
}

export interface IslamicQuizQuestion {
  id: string;
  topic: string;
  level: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
  citation: string;
}

export interface IslamicQuizResponse {
  topic: string;
  level: string;
  questions: IslamicQuizQuestion[];
}
