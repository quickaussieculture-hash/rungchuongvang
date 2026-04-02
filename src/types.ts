export enum GameStatus {
  ROLE_SELECTION = 'ROLE_SELECTION',
  SETUP = 'SETUP',
  LOBBY = 'LOBBY',
  PREPARING = 'PREPARING',
  PLAYING = 'PLAYING',
  LIFELINE = 'LIFELINE',
  FINISHED = 'FINISHED'
}

export enum UserRole {
  TEACHER = 'TEACHER',
  STUDENT = 'STUDENT'
}

export interface Student {
  id: string;
  name: string;
  className: string;
  score: number;
  correctCount: number;
  isEliminated: boolean;
  status: 'WAITING' | 'READY' | 'PLAYING';
}

export type QuestionType = 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'SHORT_ANSWER' | 'MULTIPLE_TRUE_FALSE';

export interface Question {
  id: number;
  type: QuestionType;
  content: string;
  options?: string[];
  answer: string;
  explanation: string;
}

export interface GameConfig {
  roomCode: string;
  subject: string;
  grade: string;
  topic: string;
  difficulty: string;
  questionCount: number;
  pointsPerCorrect: number;
}
