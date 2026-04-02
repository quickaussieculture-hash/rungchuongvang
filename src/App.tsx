/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Trophy, 
  Users, 
  BookOpen, 
  Settings, 
  Play, 
  CheckCircle2, 
  XCircle, 
  RotateCcw, 
  ChevronRight, 
  ChevronLeft,
  Bell,
  Timer,
  Music,
  Heart,
  Plus,
  Trash2,
  ListOrdered,
  LogIn,
  UserCircle,
  GraduationCap,
  DoorOpen,
  Hash,
  Send,
  Check,
  X,
  FileText,
  Upload,
  Edit
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import * as mammoth from 'mammoth';
import { GameStatus, UserRole, Student, Question, GameConfig, QuestionType } from './types';
import { generateQuestions } from './services/geminiService';

export default function App() {
  // Global State
  const [role, setRole] = useState<UserRole | null>(null);
  const [status, setStatus] = useState<GameStatus>(GameStatus.ROLE_SELECTION);
  
  // Teacher State
  const [config, setConfig] = useState<GameConfig>({
    roomCode: '',
    subject: 'Toán',
    grade: '12',
    topic: '',
    difficulty: 'Trung bình',
    questionCount: 10,
    pointsPerCorrect: 10
  });
  
  const [students, setStudents] = useState<Student[]>([]);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [manualQuestionsText, setManualQuestionsText] = useState('');
  const [useManualQuestions, setUseManualQuestions] = useState(false);
  const [isManualEntryMode, setIsManualEntryMode] = useState<'AI' | 'MANUAL' | 'WORD'>('AI');
  const [manualQuestion, setManualQuestion] = useState<Partial<Question>>({
    type: 'MULTIPLE_CHOICE',
    content: '',
    options: ['', '', '', ''],
    answer: '',
    explanation: ''
  });
  const [selectedAnswers, setSelectedAnswers] = useState<string[]>([]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [timeLeft, setTimeLeft] = useState(15);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [loading, setLoading] = useState(false);
  const [newStudentInput, setNewStudentInput] = useState('');
  const [subjects, setSubjects] = useState(['Toán', 'Lý', 'Hóa', 'Sinh', 'Sử', 'Địa', 'GDCD', 'Tiếng Anh', 'Văn']);
  const [newSubject, setNewSubject] = useState('');
  const [editingQuestionIndex, setEditingQuestionIndex] = useState<number | null>(null);
  const [isEditingModalOpen, setIsEditingModalOpen] = useState(false);

  // Student State
  const [studentInfo, setStudentInfo] = useState({ name: '', className: '', roomCode: '' });
  const [isJoined, setIsJoined] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const [soundEffect, setSoundEffect] = useState<string | null>(null);

  useEffect(() => {
    if (isTimerRunning && timeLeft > 0) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => prev - 1);
      }, 1000);
    } else if (timeLeft === 0) {
      setIsTimerRunning(false);
      setSoundEffect('[SOUND_TIMEUP] - Chuông báo hết giờ!');
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isTimerRunning, timeLeft]);

  // Handlers
  const handleSelectRole = (selectedRole: UserRole) => {
    setRole(selectedRole);
    if (selectedRole === UserRole.TEACHER) {
      setStatus(GameStatus.SETUP);
    } else {
      setStatus(GameStatus.LOBBY);
    }
  };

  const handleCreateRoom = () => {
    if (!config.roomCode) {
      alert('Vui lòng nhập mã phòng!');
      return;
    }
    setSoundEffect(`[ROOM_CREATED: ${config.roomCode}] - Phòng đã được tạo thành công!`);
    setStatus(GameStatus.LOBBY);
  };

  const handleJoinRoom = () => {
    if (!studentInfo.name || !studentInfo.className || !studentInfo.roomCode) {
      alert('Vui lòng nhập đầy đủ thông tin!');
      return;
    }
    setIsJoined(true);
    setSoundEffect('[MUSIC_WAITING] - Đang ở trong phòng chờ...');
  };

  const addManualQuestion = () => {
    if (!manualQuestion.content) {
      alert('Vui lòng nhập nội dung câu hỏi!');
      return;
    }

    let finalAnswer = manualQuestion.answer || '';
    if (manualQuestion.type === 'MULTIPLE_TRUE_FALSE') {
      if (selectedAnswers.length === 0) {
        alert('Vui lòng chọn ít nhất một đáp án đúng!');
        return;
      }
      finalAnswer = selectedAnswers.sort().join(', ');
    } else if (!finalAnswer) {
      alert('Vui lòng nhập đáp án!');
      return;
    }
    
    const newQ: Question = {
      id: questions.length + 1,
      type: manualQuestion.type as QuestionType,
      content: manualQuestion.content,
      options: (manualQuestion.type === 'MULTIPLE_CHOICE' || manualQuestion.type === 'MULTIPLE_TRUE_FALSE') 
        ? manualQuestion.options?.map((opt, i) => `${String.fromCharCode(65 + i)}. ${opt}`) 
        : undefined,
      answer: finalAnswer,
      explanation: manualQuestion.explanation || ''
    };
    
    setQuestions([...questions, newQ]);
    setManualQuestion({
      type: manualQuestion.type,
      content: '',
      options: ['', '', '', ''],
      answer: '',
      explanation: ''
    });
    setSelectedAnswers([]);
  };

  const startEditingQuestion = (index: number) => {
    setEditingQuestionIndex(index);
    const q = questions[index];
    // We need to strip the "A. ", "B. " etc from options if they exist
    const options = q.options?.map(opt => opt.replace(/^[A-D]\.\s*/, '')) || ['', '', '', ''];
    setManualQuestion({ 
      ...q,
      options: options
    });
    if (q.type === 'MULTIPLE_TRUE_FALSE') {
      setSelectedAnswers(q.answer.split(', ').map(s => s.trim()));
    } else {
      setSelectedAnswers([]);
    }
    setIsEditingModalOpen(true);
  };

  const saveEditedQuestion = () => {
    if (editingQuestionIndex === null) return;
    
    let finalAnswer = manualQuestion.answer || '';
    if (manualQuestion.type === 'MULTIPLE_TRUE_FALSE') {
      finalAnswer = selectedAnswers.sort().join(', ');
    }
    
    const updatedQuestions = [...questions];
    updatedQuestions[editingQuestionIndex] = {
      ...questions[editingQuestionIndex],
      type: manualQuestion.type as QuestionType,
      content: manualQuestion.content || '',
      options: (manualQuestion.type === 'MULTIPLE_CHOICE' || manualQuestion.type === 'MULTIPLE_TRUE_FALSE') 
        ? manualQuestion.options?.map((opt, i) => `${String.fromCharCode(65 + i)}. ${opt}`) 
        : undefined,
      answer: finalAnswer,
      explanation: manualQuestion.explanation || ''
    };
    
    setQuestions(updatedQuestions);
    setIsEditingModalOpen(false);
    setEditingQuestionIndex(null);
    setManualQuestion({
      type: 'MULTIPLE_CHOICE',
      content: '',
      options: ['', '', '', ''],
      answer: '',
      explanation: ''
    });
    setSelectedAnswers([]);
  };

  const toggleAnswer = (val: string) => {
    if (selectedAnswers.includes(val)) {
      setSelectedAnswers(selectedAnswers.filter(a => a !== val));
    } else {
      setSelectedAnswers([...selectedAnswers, val]);
    }
  };

  const handleWordUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    try {
      const reader = new FileReader();
      reader.onload = async (event) => {
        const arrayBuffer = event.target?.result as ArrayBuffer;
        const result = await mammoth.convertToHtml({ arrayBuffer });
        const html = result.value;
        
        // Yield to the event loop to allow the loading state to paint
        await new Promise(resolve => setTimeout(resolve, 10));
        
        // Parse HTML to extract questions
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        const paragraphs = Array.from(doc.querySelectorAll('p'));
        
        const newQuestions: Question[] = [];
        let currentQ: Partial<Question> | null = null;
        
        paragraphs.forEach((p) => {
          const text = p.textContent?.trim() || '';
          const isUnderlined = p.querySelector('u') !== null || p.getAttribute('style')?.includes('underline');
          
          // Detect Question start: "Câu 1:", "Câu 1.", "Câu:"
          if (text.match(/^Câu\s*\d*[:.]/i)) {
            if (currentQ && currentQ.content) {
              newQuestions.push(finalizeQuestion(currentQ, newQuestions.length + 1));
            }
            currentQ = {
              content: text.replace(/^Câu\s*\d*[:.]\s*/i, ''),
              options: [],
              answer: '',
              type: 'MULTIPLE_CHOICE',
              explanation: ''
            };
          } else if (currentQ) {
            // Detect Options: "A.", "B.", "C.", "D."
            const optMatch = text.match(/^([A-D])[\s.]/i);
            if (optMatch) {
              const optLetter = optMatch[1].toUpperCase();
              const optContent = text;
              currentQ.options?.push(optContent);
              
              // Check if this option is the answer (underlined)
              // Mammoth wraps underlined text in <u>
              const hasUnderline = p.querySelector('u') !== null;
              if (hasUnderline) {
                if (currentQ.answer) {
                  currentQ.answer += `, ${optLetter}`;
                  currentQ.type = 'MULTIPLE_TRUE_FALSE';
                } else {
                  currentQ.answer = optLetter;
                }
              }
            } else if (text) {
              // If it's not an option, it might be part of the question content or a short answer
              if (currentQ.options && currentQ.options.length > 0) {
                // Already have options, maybe this is the answer for short answer or explanation
                if (isUnderlined) {
                  currentQ.answer = text;
                  currentQ.type = 'SHORT_ANSWER';
                } else {
                  currentQ.explanation += (currentQ.explanation ? ' ' : '') + text;
                }
              } else {
                currentQ.content += (currentQ.content ? ' ' : '') + text;
                if (isUnderlined) {
                  currentQ.answer = text;
                  currentQ.type = 'SHORT_ANSWER';
                }
              }
            }
          }
        });
        
        if (currentQ && currentQ.content) {
          newQuestions.push(finalizeQuestion(currentQ, newQuestions.length + 1));
        }
        
        setQuestions([...questions, ...newQuestions]);
        setLoading(false);
        alert(`Đã tải lên ${newQuestions.length} câu hỏi từ file Word!`);
      };
      reader.readAsArrayBuffer(file);
    } catch (error) {
      console.error('Lỗi khi đọc file Word:', error);
      alert('Không thể đọc file Word. Vui lòng kiểm tra lại định dạng.');
      setLoading(false);
    }
  };

  const finalizeQuestion = (q: Partial<Question>, id: number): Question => {
    return {
      id,
      type: q.type as QuestionType || 'MULTIPLE_CHOICE',
      content: q.content || '',
      options: q.options && q.options.length > 0 ? q.options : undefined,
      answer: q.answer || '',
      explanation: q.explanation || ''
    };
  };

  const handleGenerateAI = async () => {
    setLoading(true);
    // Yield to the event loop to allow the loading state to paint
    await new Promise(resolve => setTimeout(resolve, 10));
    
    try {
      const generated = await generateQuestions(config);
      if (generated.length > 0) {
        setQuestions([...questions, ...generated]);
        setSoundEffect(`[AI_GENERATED] - Đã soạn xong ${generated.length} câu hỏi!`);
      } else {
        alert('Không thể soạn câu hỏi tự động. Vui lòng thử lại.');
      }
    } catch (error) {
      console.error('Lỗi khi soạn câu hỏi:', error);
      alert('Không thể soạn câu hỏi tự động. Vui lòng thử lại.');
    }
    setLoading(false);
  };

  const handleStartGame = async () => {
    if (students.length === 0) {
      alert('Vui lòng nhập danh sách học sinh!');
      return;
    }

    let finalQuestions: Question[] = [];

    if (isManualEntryMode === 'MANUAL' || isManualEntryMode === 'WORD') {
      if (questions.length === 0) {
        alert('Vui lòng soạn hoặc tải lên ít nhất một câu hỏi!');
        return;
      }
      finalQuestions = questions;
    } else if (useManualQuestions) {
      setLoading(true);
      // Yield to the event loop to allow the loading state to paint
      await new Promise(resolve => setTimeout(resolve, 10));
      
      try {
        const parsed = JSON.parse(manualQuestionsText);
        if (Array.isArray(parsed)) {
          finalQuestions = parsed.map((q: any, i: number) => ({
            ...q,
            id: q.id || i + 1,
            type: q.type || 'MULTIPLE_CHOICE'
          }));
        } else {
          throw new Error('Dữ liệu không phải mảng');
        }
      } catch (e) {
        alert('Định dạng câu hỏi thủ công không hợp lệ. Vui lòng sử dụng định dạng JSON mảng.');
        setLoading(false);
        return;
      }
      setLoading(false);
    } else {
      if (questions.length > 0) {
        finalQuestions = questions;
      } else {
        setLoading(true);
        // Yield to the event loop to allow the loading state to paint
        await new Promise(resolve => setTimeout(resolve, 10));
        
        try {
          const generated = await generateQuestions(config);
          finalQuestions = generated;
        } catch (error) {
          console.error('Lỗi khi soạn câu hỏi:', error);
          alert('Không thể soạn câu hỏi tự động. Vui lòng thử lại hoặc nhập thủ công.');
          setLoading(false);
          return;
        }
        setLoading(false);
      }
    }

    if (finalQuestions.length === 0) {
      alert('Không có câu hỏi nào để bắt đầu!');
      return;
    }

    setQuestions(finalQuestions);
    setStatus(GameStatus.PLAYING);
    setCurrentQuestionIndex(0);
    setTimeLeft(15);
    setIsTimerRunning(false);
    setShowAnswer(false);
    setSoundEffect('[MUSIC_START] - Nhạc bắt đầu câu hỏi!');
  };

  const addStudent = () => {
    if (newStudentInput.trim()) {
      // Format: [Tên - Lớp], [Tên - Lớp]
      const entries = newStudentInput.split(/],/).map(e => e.replace(/[\[\]]/g, '').trim());
      const newOnes = entries.map(entry => {
        const [name, className] = entry.split('-').map(s => s.trim());
        return {
          id: Math.random().toString(36).substr(2, 9),
          name: name || 'Ẩn danh',
          className: className || 'Không rõ',
          score: 0,
          correctCount: 0,
          isEliminated: false,
          status: 'READY' as const
        };
      });
      setStudents([...students, ...newOnes]);
      setNewStudentInput('');
    }
  };

  const addSubject = () => {
    if (newSubject.trim() && !subjects.includes(newSubject.trim())) {
      setSubjects([...subjects, newSubject.trim()]);
      setConfig({ ...config, subject: newSubject.trim() });
      setNewSubject('');
    }
  };

  const handleCorrect = (studentId: string) => {
    setStudents(students.map(s => {
      if (s.id === studentId) {
        return {
          ...s,
          score: s.score + config.pointsPerCorrect,
          correctCount: s.correctCount + 1
        };
      }
      return s;
    }));
  };

  const handleEliminate = (studentId: string) => {
    setStudents(students.map(s => {
      if (s.id === studentId) {
        return { ...s, isEliminated: true };
      }
      return s;
    }));
  };

  const nextQuestion = () => {
    if (currentQuestionIndex < questions.length - 1) {
      setCurrentQuestionIndex(currentQuestionIndex + 1);
      setShowAnswer(false);
      setTimeLeft(15);
      setIsTimerRunning(false);
      setSoundEffect('[MUSIC_START] - Nhạc bắt đầu câu hỏi!');
    } else {
      setStatus(GameStatus.FINISHED);
    }
  };

  const activeStudents = students.filter(s => !s.isEliminated);
  const totalStudents = students.length;
  const lifelineNeeded = activeStudents.length < totalStudents * 0.1 && activeStudents.length > 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans">
      {/* Header */}
      <header className="bg-yellow-500 text-white p-6 shadow-lg flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="bg-white p-2 rounded-full">
            <Bell className="text-yellow-600 w-8 h-8" />
          </div>
          <h1 className="text-3xl font-bold tracking-tight">Rung Chuông Vàng Pro</h1>
        </div>
        <div className="flex items-center gap-4">
          {status !== GameStatus.ROLE_SELECTION && (
            <button 
              onClick={() => {
                setStatus(GameStatus.ROLE_SELECTION);
                setRole(null);
                setStudents([]);
                setIsJoined(false);
              }}
              className="flex items-center gap-2 bg-yellow-600 hover:bg-yellow-700 px-4 py-2 rounded-lg transition-colors"
            >
              <RotateCcw size={20} />
              Thoát
            </button>
          )}
        </div>
      </header>

      <main className="max-w-6xl mx-auto p-8">
        <AnimatePresence mode="wait">
          {/* ROLE SELECTION */}
          {status === GameStatus.ROLE_SELECTION && (
            <motion.div 
              key="role-selection"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="max-w-2xl mx-auto text-center space-y-12 py-12"
            >
              <div className="space-y-4">
                <h2 className="text-4xl font-black text-slate-800">Chào mừng bạn đến với hệ thống!</h2>
                <p className="text-slate-500 text-lg">Vui lòng chọn vai trò của bạn để bắt đầu.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <button 
                  onClick={() => handleSelectRole(UserRole.TEACHER)}
                  className="group bg-white p-8 rounded-3xl shadow-xl border-2 border-transparent hover:border-yellow-500 transition-all text-center space-y-4"
                >
                  <div className="bg-yellow-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto group-hover:bg-yellow-500 group-hover:text-white transition-colors">
                    <GraduationCap size={40} />
                  </div>
                  <h3 className="text-2xl font-bold">[GV] Giáo viên</h3>
                  <p className="text-slate-400 text-sm">Khởi tạo phòng, soạn câu hỏi và điều hành trò chơi.</p>
                </button>

                <button 
                  onClick={() => handleSelectRole(UserRole.STUDENT)}
                  className="group bg-white p-8 rounded-3xl shadow-xl border-2 border-transparent hover:border-blue-500 transition-all text-center space-y-4"
                >
                  <div className="bg-blue-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto group-hover:bg-blue-500 group-hover:text-white transition-colors">
                    <Users size={40} />
                  </div>
                  <h3 className="text-2xl font-bold">[HS] Học sinh</h3>
                  <p className="text-slate-400 text-sm">Nhập mã phòng để ghi danh và tham gia thi đấu.</p>
                </button>
              </div>
            </motion.div>
          )}

          {/* TEACHER SETUP */}
          {status === GameStatus.SETUP && role === UserRole.TEACHER && (
            <motion.div 
              key="setup"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="max-w-xl mx-auto bg-white p-8 rounded-3xl shadow-xl border border-slate-200 space-y-6"
            >
              <div className="flex items-center gap-2 text-yellow-600 mb-4">
                <Settings size={24} />
                <h2 className="text-2xl font-bold">Thiết lập phòng thi</h2>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">Mã phòng (ví dụ: GV123)</label>
                  <div className="relative">
                    <Hash className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={20} />
                    <input 
                      type="text" 
                      placeholder="Nhập mã phòng..."
                      value={config.roomCode}
                      onChange={(e) => setConfig({ ...config, roomCode: e.target.value })}
                      className="w-full pl-10 pr-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-yellow-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">Môn học</label>
                  <div className="flex gap-2">
                    <select 
                      value={config.subject}
                      onChange={(e) => setConfig({ ...config, subject: e.target.value })}
                      className="flex-1 p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-yellow-500 outline-none"
                    >
                      {subjects.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <div className="flex gap-1">
                      <input 
                        type="text" 
                        placeholder="Thêm môn..."
                        value={newSubject}
                        onChange={(e) => setNewSubject(e.target.value)}
                        className="w-32 p-3 border border-slate-300 rounded-xl text-sm"
                      />
                      <button onClick={addSubject} className="bg-slate-100 p-3 rounded-xl hover:bg-slate-200">
                        <Plus size={20} />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">Khối lớp</label>
                  <select 
                    value={config.grade}
                    onChange={(e) => setConfig({ ...config, grade: e.target.value })}
                    className="w-full p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-yellow-500 outline-none"
                  >
                    <option value="10">Lớp 10</option>
                    <option value="11">Lớp 11</option>
                    <option value="12">Lớp 12</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-600 mb-1">Chủ đề (không bắt buộc)</label>
                  <input 
                    type="text" 
                    placeholder="Ví dụ: Đạo hàm, Lịch sử Đảng, ..."
                    value={config.topic}
                    onChange={(e) => setConfig({ ...config, topic: e.target.value })}
                    className="w-full p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-yellow-500 outline-none"
                  />
                </div>
              </div>

              <button 
                onClick={handleCreateRoom}
                className="w-full bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2"
              >
                TẠO PHÒNG CHỜ
              </button>
            </motion.div>
          )}

          {/* LOBBY SCREEN (Teacher & Student) */}
          {status === GameStatus.LOBBY && (
            <motion.div 
              key="lobby"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="grid grid-cols-1 md:grid-cols-2 gap-8"
            >
              {role === UserRole.TEACHER ? (
                <>
                  {/* Teacher Lobby View */}
                  <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-200 space-y-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-yellow-600">
                        <DoorOpen size={24} />
                        <h2 className="text-2xl font-bold">Phòng chờ: {config.roomCode}</h2>
                      </div>
                      <div className="bg-green-100 text-green-700 px-3 py-1 rounded-full text-xs font-bold animate-pulse">
                        ĐANG MỞ
                      </div>
                    </div>

                    <div className="space-y-4">
                      <label className="block text-sm font-medium text-slate-600">Ghi danh học sinh (Định dạng: [Tên - Lớp])</label>
                      <textarea 
                        placeholder="Ví dụ: [Nguyễn Văn A - 12A1], [Trần Thị B - 12A1]"
                        value={newStudentInput}
                        onChange={(e) => setNewStudentInput(e.target.value)}
                        className="w-full p-4 border border-slate-300 rounded-2xl h-32 focus:ring-2 focus:ring-yellow-500 outline-none resize-none"
                      />
                      <button 
                        onClick={addStudent}
                        className="w-full bg-slate-800 text-white py-3 rounded-xl hover:bg-slate-900 transition-colors flex items-center justify-center gap-2"
                      >
                        <Send size={18} />
                        Xác nhận ghi danh
                      </button>
                    </div>

                    <div className="pt-6 border-t border-slate-100">
                      <h3 className="font-bold mb-4">Danh sách đã vào phòng ({students.length})</h3>
                      <div className="space-y-2 max-h-48 overflow-y-auto pr-2">
                        {students.map(s => (
                          <div key={s.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-xl">
                            <span className="font-medium">{s.name} - {s.className}</span>
                            <span className="text-xs text-green-600 font-bold">SẴN SÀNG</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Question Creation View */}
                  <div className="bg-white p-8 rounded-3xl shadow-xl border border-slate-200 space-y-6">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-blue-600">
                        <BookOpen size={24} />
                        <h2 className="text-2xl font-bold">Soạn câu hỏi</h2>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mb-4">
                      <button 
                        onClick={() => setIsManualEntryMode('AI')}
                        className={`px-3 py-2 rounded-lg text-xs font-bold transition-all ${isManualEntryMode === 'AI' ? 'bg-yellow-500 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                      >
                        AI Soạn / JSON
                      </button>
                      <button 
                        onClick={() => setIsManualEntryMode('MANUAL')}
                        className={`px-3 py-2 rounded-lg text-xs font-bold transition-all ${isManualEntryMode === 'MANUAL' ? 'bg-yellow-500 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                      >
                        Soạn từng câu
                      </button>
                      <button 
                        onClick={() => setIsManualEntryMode('WORD')}
                        className={`px-3 py-2 rounded-lg text-xs font-bold transition-all ${isManualEntryMode === 'WORD' ? 'bg-yellow-500 text-white shadow-md' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                      >
                        <div className="flex items-center gap-1">
                          <FileText size={14} />
                          Tải File Word
                        </div>
                      </button>
                    </div>

                    {isManualEntryMode === 'AI' ? (
                      <div className="space-y-4">
                        <div>
                          <label className="block text-sm font-medium text-slate-600 mb-1">Chủ đề câu hỏi</label>
                          <input 
                            type="text" 
                            placeholder="Nhập chủ đề (ví dụ: Hình học không gian, Chiến dịch Điện Biên Phủ...)"
                            value={config.topic}
                            onChange={(e) => setConfig({ ...config, topic: e.target.value })}
                            className="w-full p-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-yellow-500 outline-none"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-slate-600 mb-1">Khối lớp</label>
                            <select 
                              value={config.grade}
                              onChange={(e) => setConfig({ ...config, grade: e.target.value })}
                              className="w-full p-3 border border-slate-300 rounded-xl"
                            >
                              <option value="10">10</option>
                              <option value="11">11</option>
                              <option value="12">12</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-slate-600 mb-1">Số lượng</label>
                            <input 
                              type="number" 
                              value={config.questionCount}
                              onChange={(e) => setConfig({ ...config, questionCount: parseInt(e.target.value) })}
                              className="w-full p-3 border border-slate-300 rounded-xl"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-slate-600 mb-1">Độ khó</label>
                            <select 
                              value={config.difficulty}
                              onChange={(e) => setConfig({ ...config, difficulty: e.target.value })}
                              className="w-full p-3 border border-slate-300 rounded-xl"
                            >
                              <option value="Dễ">Dễ</option>
                              <option value="Trung bình">Trung bình</option>
                              <option value="Khó">Khó</option>
                            </select>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <input 
                            type="checkbox" 
                            checked={useManualQuestions}
                            onChange={(e) => setUseManualQuestions(e.target.checked)}
                            className="w-4 h-4 text-yellow-500 rounded"
                          />
                          <span className="text-sm font-medium">Sử dụng câu hỏi JSON</span>
                        </div>

                        {useManualQuestions && (
                          <textarea 
                            placeholder='[{"content": "Câu hỏi?", "options": ["A. Có", "B. Không"], "answer": "A", "explanation": "..."}]'
                            value={manualQuestionsText}
                            onChange={(e) => setManualQuestionsText(e.target.value)}
                            className="w-full p-3 border border-slate-300 rounded-xl h-32 text-xs font-mono"
                          />
                        )}

                        {!useManualQuestions && (
                          <button 
                            onClick={handleGenerateAI}
                            disabled={loading}
                            className="w-full bg-blue-600 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-blue-700 transition-colors disabled:opacity-50"
                          >
                            {loading ? <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div> : <Plus size={18} />}
                            SOẠN CÂU HỎI BẰNG AI
                          </button>
                        )}
                      </div>
                    ) : isManualEntryMode === 'MANUAL' ? (
                      <div className="space-y-4">
                        <div className="flex flex-wrap gap-2 mb-2">
                          {(['MULTIPLE_CHOICE', 'MULTIPLE_TRUE_FALSE', 'TRUE_FALSE', 'SHORT_ANSWER'] as QuestionType[]).map(t => (
                            <button 
                              key={t}
                              onClick={() => setManualQuestion({ ...manualQuestion, type: t })}
                              className={`px-3 py-1 rounded-full text-[10px] font-bold border transition-all ${manualQuestion.type === t ? 'bg-yellow-100 border-yellow-500 text-yellow-700' : 'bg-white border-slate-200 text-slate-400'}`}
                            >
                              {t === 'MULTIPLE_CHOICE' ? 'Trắc nghiệm' : t === 'MULTIPLE_TRUE_FALSE' ? 'Đúng/Sai (A-D)' : t === 'TRUE_FALSE' ? 'Đúng/Sai (Chung)' : 'Trả lời ngắn'}
                            </button>
                          ))}
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-slate-600 mb-1">Câu {questions.length + 1}: Nội dung câu hỏi</label>
                          <textarea 
                            value={manualQuestion.content}
                            onChange={(e) => setManualQuestion({ ...manualQuestion, content: e.target.value })}
                            className="w-full p-3 border border-slate-300 rounded-xl h-20 text-sm"
                          />
                        </div>

                        {(manualQuestion.type === 'MULTIPLE_CHOICE' || manualQuestion.type === 'MULTIPLE_TRUE_FALSE') && (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {manualQuestion.options?.map((opt, i) => (
                              <div key={i} className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                                <div className="flex-1">
                                  <label className="block text-[10px] font-medium text-slate-400">Lựa chọn {String.fromCharCode(65 + i)}</label>
                                  <input 
                                    type="text" 
                                    value={opt}
                                    onChange={(e) => {
                                      const newOpts = [...(manualQuestion.options || [])];
                                      newOpts[i] = e.target.value;
                                      setManualQuestion({ ...manualQuestion, options: newOpts });
                                    }}
                                    className="w-full bg-transparent border-none text-sm focus:ring-0 p-0"
                                    placeholder={`Nội dung đáp án ${String.fromCharCode(65 + i)}`}
                                  />
                                </div>
                                {manualQuestion.type === 'MULTIPLE_TRUE_FALSE' && (
                                  <button 
                                    onClick={() => toggleAnswer(String.fromCharCode(65 + i))}
                                    className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all ${
                                      selectedAnswers.includes(String.fromCharCode(65 + i))
                                        ? 'bg-green-50 border-green-500 text-white'
                                        : 'bg-white border-slate-200 text-slate-300'
                                    }`}
                                  >
                                    <Check size={16} />
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-4">
                          {manualQuestion.type !== 'MULTIPLE_TRUE_FALSE' && (
                            <div>
                              <label className="block text-sm font-medium text-slate-600 mb-1">Đáp án đúng</label>
                              {manualQuestion.type === 'MULTIPLE_CHOICE' ? (
                                <select 
                                  value={manualQuestion.answer}
                                  onChange={(e) => setManualQuestion({ ...manualQuestion, answer: e.target.value })}
                                  className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                                >
                                  <option value="">Chọn đáp án</option>
                                  <option value="A">A</option>
                                  <option value="B">B</option>
                                  <option value="C">C</option>
                                  <option value="D">D</option>
                                </select>
                              ) : manualQuestion.type === 'TRUE_FALSE' ? (
                                <select 
                                  value={manualQuestion.answer}
                                  onChange={(e) => setManualQuestion({ ...manualQuestion, answer: e.target.value })}
                                  className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                                >
                                  <option value="">Chọn đáp án</option>
                                  <option value="Đúng">Đúng</option>
                                  <option value="Sai">Sai</option>
                                </select>
                              ) : (
                                <input 
                                  type="text" 
                                  value={manualQuestion.answer}
                                  onChange={(e) => setManualQuestion({ ...manualQuestion, answer: e.target.value })}
                                  className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                                />
                              )}
                            </div>
                          )}
                          <div className={manualQuestion.type === 'MULTIPLE_TRUE_FALSE' ? 'col-span-2' : ''}>
                            <label className="block text-sm font-medium text-slate-600 mb-1">Giải thích (không bắt buộc)</label>
                            <input 
                              type="text" 
                              value={manualQuestion.explanation}
                              onChange={(e) => setManualQuestion({ ...manualQuestion, explanation: e.target.value })}
                              className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                            />
                          </div>
                        </div>

                        <button 
                          onClick={addManualQuestion}
                          className="w-full bg-slate-800 text-white py-3 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-slate-900 transition-colors"
                        >
                          <Plus size={18} />
                          THÊM CÂU HỎI
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <div className="p-8 border-2 border-dashed border-slate-200 rounded-3xl flex flex-col items-center justify-center text-center bg-slate-50 hover:bg-slate-100 transition-all cursor-pointer relative group">
                          <input 
                            type="file" 
                            accept=".docx"
                            onChange={handleWordUpload}
                            className="absolute inset-0 opacity-0 cursor-pointer"
                          />
                          <div className="w-16 h-16 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                            <Upload size={32} />
                          </div>
                          <h3 className="font-bold text-slate-700 mb-1">Tải lên File Word (.docx)</h3>
                          <p className="text-xs text-slate-400 max-w-[200px]">
                            Hệ thống sẽ tự động trích xuất câu hỏi và đáp án gạch chân.
                          </p>
                        </div>

                        <div className="bg-blue-50 p-4 rounded-2xl border border-blue-100">
                          <h4 className="text-xs font-bold text-blue-700 uppercase mb-2 flex items-center gap-1">
                            <Settings size={12} />
                            Định dạng file chuẩn:
                          </h4>
                          <ul className="text-[10px] text-blue-600 space-y-1 list-disc pl-4">
                            <li>Câu hỏi bắt đầu bằng: <b>Câu 1:</b> hoặc <b>Câu.</b></li>
                            <li>Đáp án trắc nghiệm: <b>A. B. C. D.</b></li>
                            <li>Đáp án đúng: <b>Gạch chân</b> dưới chữ cái A, B, C hoặc D.</li>
                            <li>Nếu gạch chân nhiều đáp án, hệ thống sẽ tự hiểu là câu hỏi Đúng/Sai (A-D).</li>
                            <li>Nếu không có A. B. C. D. và có gạch chân, hệ thống sẽ hiểu là Trả lời ngắn.</li>
                          </ul>
                        </div>
                      </div>
                    )}

                    {questions.length > 0 && (
                      <div className="pt-4 border-t border-slate-100">
                        <h4 className="text-xs font-bold text-slate-400 uppercase mb-3">
                          {isManualEntryMode === 'WORD' ? `Đã trích xuất ${questions.length} câu hỏi` : `Danh sách câu hỏi đã soạn (${questions.length})`}
                        </h4>
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-2">
                          {questions.map((q, idx) => (
                            <div key={idx} className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs flex items-start gap-3 group">
                              <span className="bg-yellow-500 text-white w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 font-bold">
                                {idx + 1}
                              </span>
                              <div className="flex-1">
                                <p className="font-bold text-slate-700 line-clamp-1">{q.content}</p>
                                <p className="text-slate-400 mt-1">Đáp án: <span className="text-green-600 font-bold">{q.answer}</span></p>
                              </div>
                              <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                <button 
                                  onClick={() => startEditingQuestion(idx)}
                                  className="text-slate-400 hover:text-blue-500 p-1"
                                  title="Kiểm tra / Sửa"
                                >
                                  <Edit size={14} />
                                </button>
                                <button 
                                  onClick={() => setQuestions(questions.filter((_, i) => i !== idx))}
                                  className="text-slate-400 hover:text-red-500 p-1"
                                  title="Xóa"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <button 
                      onClick={handleStartGame}
                      disabled={loading || students.length === 0}
                      className="w-full bg-yellow-500 hover:bg-yellow-600 text-white font-bold py-4 rounded-2xl shadow-lg transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                    >
                      {loading ? <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div> : '[BẮT ĐẦU] KHÓA PHÒNG & THI'}
                    </button>
                    {soundEffect && <div className="text-center text-xs text-yellow-600 font-bold">{soundEffect}</div>}
                  </div>

                  {/* EDIT QUESTION MODAL */}
                  <AnimatePresence>
                    {isEditingModalOpen && (
                      <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
                        <motion.div 
                          initial={{ opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.9 }}
                          className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl overflow-hidden"
                        >
                          <div className="bg-slate-800 p-6 text-white flex items-center justify-between">
                            <h3 className="text-xl font-bold flex items-center gap-2">
                              <Edit size={20} />
                              Chỉnh sửa câu hỏi {editingQuestionIndex !== null ? editingQuestionIndex + 1 : ''}
                            </h3>
                            <button onClick={() => setIsEditingModalOpen(false)} className="hover:bg-slate-700 p-2 rounded-full transition-colors">
                              <X size={24} />
                            </button>
                          </div>
                          
                          <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                            <div className="flex flex-wrap gap-2 mb-2">
                              {(['MULTIPLE_CHOICE', 'MULTIPLE_TRUE_FALSE', 'TRUE_FALSE', 'SHORT_ANSWER'] as QuestionType[]).map(t => (
                                <button 
                                  key={t}
                                  onClick={() => setManualQuestion({ ...manualQuestion, type: t })}
                                  className={`px-3 py-1 rounded-full text-[10px] font-bold border transition-all ${manualQuestion.type === t ? 'bg-yellow-100 border-yellow-500 text-yellow-700' : 'bg-white border-slate-200 text-slate-400'}`}
                                >
                                  {t === 'MULTIPLE_CHOICE' ? 'Trắc nghiệm' : t === 'MULTIPLE_TRUE_FALSE' ? 'Đúng/Sai (A-D)' : t === 'TRUE_FALSE' ? 'Đúng/Sai (Chung)' : 'Trả lời ngắn'}
                                </button>
                              ))}
                            </div>

                            <div>
                              <label className="block text-sm font-medium text-slate-600 mb-1">Nội dung câu hỏi</label>
                              <textarea 
                                value={manualQuestion.content}
                                onChange={(e) => setManualQuestion({ ...manualQuestion, content: e.target.value })}
                                className="w-full p-3 border border-slate-300 rounded-xl h-24 text-sm"
                              />
                            </div>

                            {(manualQuestion.type === 'MULTIPLE_CHOICE' || manualQuestion.type === 'MULTIPLE_TRUE_FALSE') && (
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {manualQuestion.options?.map((opt, i) => (
                                  <div key={i} className="flex items-center gap-2 bg-slate-50 p-2 rounded-xl border border-slate-200">
                                    <div className="flex-1">
                                      <label className="block text-[10px] font-medium text-slate-400">Lựa chọn {String.fromCharCode(65 + i)}</label>
                                      <input 
                                        type="text" 
                                        value={opt}
                                        onChange={(e) => {
                                          const newOpts = [...(manualQuestion.options || [])];
                                          newOpts[i] = e.target.value;
                                          setManualQuestion({ ...manualQuestion, options: newOpts });
                                        }}
                                        className="w-full bg-transparent border-none text-sm focus:ring-0 p-0"
                                      />
                                    </div>
                                    {manualQuestion.type === 'MULTIPLE_TRUE_FALSE' && (
                                      <button 
                                        onClick={() => toggleAnswer(String.fromCharCode(65 + i))}
                                        className={`w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all ${
                                          selectedAnswers.includes(String.fromCharCode(65 + i))
                                            ? 'bg-green-50 border-green-500 text-white'
                                            : 'bg-white border-slate-200 text-slate-300'
                                        }`}
                                      >
                                        <Check size={16} />
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            )}

                            <div className="grid grid-cols-2 gap-4">
                              {manualQuestion.type !== 'MULTIPLE_TRUE_FALSE' && (
                                <div>
                                  <label className="block text-sm font-medium text-slate-600 mb-1">Đáp án đúng</label>
                                  {manualQuestion.type === 'MULTIPLE_CHOICE' ? (
                                    <select 
                                      value={manualQuestion.answer}
                                      onChange={(e) => setManualQuestion({ ...manualQuestion, answer: e.target.value })}
                                      className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                                    >
                                      <option value="">Chọn đáp án</option>
                                      <option value="A">A</option>
                                      <option value="B">B</option>
                                      <option value="C">C</option>
                                      <option value="D">D</option>
                                    </select>
                                  ) : manualQuestion.type === 'TRUE_FALSE' ? (
                                    <select 
                                      value={manualQuestion.answer}
                                      onChange={(e) => setManualQuestion({ ...manualQuestion, answer: e.target.value })}
                                      className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                                    >
                                      <option value="">Chọn đáp án</option>
                                      <option value="Đúng">Đúng</option>
                                      <option value="Sai">Sai</option>
                                    </select>
                                  ) : (
                                    <input 
                                      type="text" 
                                      value={manualQuestion.answer}
                                      onChange={(e) => setManualQuestion({ ...manualQuestion, answer: e.target.value })}
                                      className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                                    />
                                  )}
                                </div>
                              )}
                              <div className={manualQuestion.type === 'MULTIPLE_TRUE_FALSE' ? 'col-span-2' : ''}>
                                <label className="block text-sm font-medium text-slate-600 mb-1">Giải thích (không bắt buộc)</label>
                                <input 
                                  type="text" 
                                  value={manualQuestion.explanation}
                                  onChange={(e) => setManualQuestion({ ...manualQuestion, explanation: e.target.value })}
                                  className="w-full p-2 border border-slate-300 rounded-lg text-sm"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="p-6 bg-slate-50 flex gap-3">
                            <button 
                              onClick={() => setIsEditingModalOpen(false)}
                              className="flex-1 bg-white border border-slate-200 text-slate-600 py-3 rounded-xl font-bold hover:bg-slate-100 transition-colors"
                            >
                              HỦY
                            </button>
                            <button 
                              onClick={saveEditedQuestion}
                              className="flex-1 bg-yellow-500 text-white py-3 rounded-xl font-bold hover:bg-yellow-600 transition-colors shadow-lg"
                            >
                              LƯU THAY ĐỔI
                            </button>
                          </div>
                        </motion.div>
                      </div>
                    )}
                  </AnimatePresence>
                </>
              ) : (
                /* Student Lobby View */
                <div className="max-w-md mx-auto col-span-2 bg-white p-8 rounded-3xl shadow-xl border border-slate-200 space-y-6">
                  {!isJoined ? (
                    <>
                      <div className="text-center space-y-2">
                        <h2 className="text-2xl font-bold">Ghi danh thi đấu</h2>
                        <p className="text-slate-400">Vui lòng nhập đúng mã phòng của giáo viên.</p>
                      </div>
                      <div className="space-y-4">
                        <input 
                          type="text" 
                          placeholder="Họ và tên"
                          value={studentInfo.name}
                          onChange={(e) => setStudentInfo({ ...studentInfo, name: e.target.value })}
                          className="w-full p-3 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <input 
                          type="text" 
                          placeholder="Lớp (ví dụ: 12A1)"
                          value={studentInfo.className}
                          onChange={(e) => setStudentInfo({ ...studentInfo, className: e.target.value })}
                          className="w-full p-3 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <input 
                          type="text" 
                          placeholder="Mã phòng"
                          value={studentInfo.roomCode}
                          onChange={(e) => setStudentInfo({ ...studentInfo, roomCode: e.target.value })}
                          className="w-full p-3 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button 
                          onClick={handleJoinRoom}
                          className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-4 rounded-2xl shadow-lg transition-all"
                        >
                          VÀO PHÒNG CHỜ
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="text-center space-y-6 py-8">
                      <div className="bg-blue-100 w-24 h-24 rounded-full flex items-center justify-center mx-auto text-blue-600 animate-bounce">
                        <Users size={48} />
                      </div>
                      <div className="space-y-2">
                        <h2 className="text-2xl font-bold">Chào {studentInfo.name}!</h2>
                        <p className="text-slate-500">Bạn đã vào phòng **{studentInfo.roomCode}** thành công.</p>
                        <div className="bg-slate-100 p-4 rounded-2xl font-bold text-slate-600">
                          TRẠNG THÁI: PHÒNG CHỜ
                        </div>
                      </div>
                      <p className="text-sm text-slate-400 italic">Vui lòng đợi giáo viên bắt đầu trò chơi...</p>
                      {soundEffect && <div className="text-xs text-blue-600 font-bold">{soundEffect}</div>}
                    </div>
                  )}
                </div>
              )}
            </motion.div>
          )}

          {/* PLAYING SCREEN (Same as before but with Class info) */}
          {status === GameStatus.PLAYING && questions.length > 0 && (
            <motion.div 
              key="playing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="space-y-8"
            >
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                <div className="lg:col-span-2 space-y-6">
                  <div className="bg-white p-8 rounded-3xl shadow-xl border-4 border-yellow-400 relative overflow-hidden">
                    <div className="absolute top-0 right-0 bg-yellow-400 text-yellow-900 px-6 py-2 rounded-bl-3xl font-bold text-lg">
                      Câu {currentQuestionIndex + 1} / {questions.length}
                    </div>
                    
                    <div className="mt-4">
                      <div className="flex items-center gap-2 mb-4">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${
                          questions[currentQuestionIndex].type === 'MULTIPLE_CHOICE' ? 'bg-blue-100 text-blue-600' :
                          questions[currentQuestionIndex].type === 'TRUE_FALSE' ? 'bg-orange-100 text-orange-600' :
                          'bg-purple-100 text-purple-600'
                        }`}>
                          {questions[currentQuestionIndex].type === 'MULTIPLE_CHOICE' ? 'Trắc nghiệm' :
                           questions[currentQuestionIndex].type === 'TRUE_FALSE' ? 'Đúng/Sai' :
                           'Trả lời ngắn'}
                        </span>
                      </div>
                      <h3 className="text-2xl font-bold mb-8 leading-tight">
                        {questions[currentQuestionIndex].content}
                      </h3>
                      
                      {(questions[currentQuestionIndex].type === 'MULTIPLE_CHOICE' || questions[currentQuestionIndex].type === 'MULTIPLE_TRUE_FALSE') && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {questions[currentQuestionIndex].options?.map((opt, idx) => {
                            const optKey = String.fromCharCode(65 + idx);
                            const isCorrect = questions[currentQuestionIndex].answer.includes(optKey);
                            return (
                              <div 
                                key={idx}
                                className={`p-4 rounded-2xl border-2 transition-all flex items-center justify-between ${
                                  showAnswer && isCorrect
                                    ? 'bg-green-50 border-green-500 text-green-700'
                                    : 'bg-slate-50 border-slate-200'
                                }`}
                              >
                                <span className="font-bold">{opt}</span>
                                {showAnswer && isCorrect && <Check size={20} className="text-green-600" />}
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {questions[currentQuestionIndex].type === 'TRUE_FALSE' && (
                        <div className="grid grid-cols-2 gap-4">
                          {['Đúng', 'Sai'].map((opt) => (
                            <div 
                              key={opt}
                              className={`p-6 rounded-2xl border-2 text-center font-bold text-xl transition-all ${
                                showAnswer && opt === questions[currentQuestionIndex].answer
                                  ? 'bg-green-50 border-green-500 text-green-700'
                                  : 'bg-slate-50 border-slate-200'
                              }`}
                            >
                              {opt}
                            </div>
                          ))}
                        </div>
                      )}

                      {questions[currentQuestionIndex].type === 'SHORT_ANSWER' && showAnswer && (
                        <div className="p-6 bg-green-50 border-2 border-green-500 rounded-2xl text-center">
                          <div className="text-xs text-green-600 font-bold uppercase mb-1">Đáp án đúng</div>
                          <div className="text-2xl font-black text-green-700">{questions[currentQuestionIndex].answer}</div>
                        </div>
                      )}
                    </div>

                    {showAnswer && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        className="mt-8 p-6 bg-blue-50 rounded-2xl border border-blue-200"
                      >
                        <div className="flex items-center gap-2 text-blue-700 font-bold mb-2">
                          <BookOpen size={20} />
                          Giải thích:
                        </div>
                        <p className="text-blue-800">{questions[currentQuestionIndex].explanation}</p>
                      </motion.div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-4 justify-center">
                    {!isTimerRunning && !showAnswer && timeLeft > 0 && (
                      <button 
                        onClick={() => {
                          setIsTimerRunning(true);
                          setSoundEffect('[MUSIC_START] - Nhạc đếm ngược 15-30 giây');
                        }}
                        className="bg-yellow-500 hover:bg-yellow-600 text-white px-8 py-4 rounded-2xl font-bold shadow-lg flex items-center gap-2"
                      >
                        <Timer size={24} />
                        BẮT ĐẦU ĐẾM NGƯỢC
                      </button>
                    )}
                    
                    {isTimerRunning && (
                      <div className="flex items-center gap-4 bg-white px-8 py-4 rounded-2xl shadow-lg border-2 border-yellow-400">
                        <Timer className="text-yellow-500 animate-pulse" size={32} />
                        <span className="text-4xl font-black text-slate-800">{timeLeft}s</span>
                      </div>
                    )}

                    {!isTimerRunning && timeLeft === 0 && !showAnswer && (
                      <button 
                        onClick={() => setShowAnswer(true)}
                        className="bg-green-500 hover:bg-green-600 text-white px-8 py-4 rounded-2xl font-bold shadow-lg flex items-center gap-2"
                      >
                        <CheckCircle2 size={24} />
                        CÔNG BỐ ĐÁP ÁN
                      </button>
                    )}

                    {showAnswer && (
                      <button 
                        onClick={nextQuestion}
                        className="bg-slate-800 hover:bg-slate-900 text-white px-8 py-4 rounded-2xl font-bold shadow-lg flex items-center gap-2"
                      >
                        Tiếp theo
                        <ChevronRight size={24} />
                      </button>
                    )}
                  </div>

                  {soundEffect && (
                    <div className="text-center p-4 bg-yellow-100 text-yellow-800 rounded-xl font-bold animate-pulse">
                      {soundEffect}
                    </div>
                  )}
                </div>

                <div className="space-y-6">
                  <div className="bg-white p-6 rounded-3xl shadow-lg border border-slate-200">
                    <div className="flex items-center gap-2 mb-4 text-yellow-600">
                      <ListOrdered size={20} />
                      <h2 className="font-bold">Bảng xếp hạng (Leaderboard)</h2>
                    </div>
                    
                    <div className="space-y-2 max-h-96 overflow-y-auto pr-2">
                      {students.map((s, idx) => (
                        <div 
                          key={s.id} 
                          className={`flex items-center justify-between p-3 rounded-xl border transition-all ${
                            s.isEliminated 
                              ? 'bg-slate-100 border-slate-200 opacity-50' 
                              : 'bg-white border-yellow-200 shadow-sm'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-xs font-black text-slate-300">#{idx + 1}</span>
                            <div>
                              <div className="font-bold text-sm">{s.name}</div>
                              <div className="text-[10px] text-slate-500">{s.className} | {s.score}đ</div>
                            </div>
                          </div>
                          {!s.isEliminated && showAnswer && (
                            <div className="flex gap-1">
                              <button onClick={() => handleCorrect(s.id)} className="p-1 text-green-500"><CheckCircle2 size={18} /></button>
                              <button onClick={() => handleEliminate(s.id)} className="p-1 text-red-500"><XCircle size={18} /></button>
                            </div>
                          )}
                          {s.isEliminated && <span className="text-[10px] font-bold text-red-500">ĐÃ LOẠI</span>}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* FINISHED SCREEN */}
          {status === GameStatus.FINISHED && (
            <motion.div 
              key="finished"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center space-y-8 py-12"
            >
              <div className="inline-block p-6 bg-yellow-100 rounded-full mb-4">
                <Trophy className="text-yellow-600 w-24 h-24" />
              </div>
              <h2 className="text-5xl font-black text-slate-900">KẾT THÚC TRÒ CHƠI!</h2>
              
              <div className="max-w-4xl mx-auto bg-white p-8 rounded-3xl shadow-2xl border border-slate-200">
                <h3 className="text-2xl font-bold mb-6">BẢNG VÀNG VINH DANH</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b-2 border-slate-100">
                        <th className="py-4 text-xs font-bold text-slate-400">Hạng</th>
                        <th className="py-4 text-xs font-bold text-slate-400">Thí sinh</th>
                        <th className="py-4 text-xs font-bold text-slate-400">Lớp</th>
                        <th className="py-4 text-xs font-bold text-slate-400">Điểm</th>
                        <th className="py-4 text-xs font-bold text-slate-400">Trạng thái</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[...students]
                        .sort((a, b) => b.score - a.score)
                        .map((s, idx) => (
                          <tr key={s.id} className="border-b border-slate-50">
                            <td className="py-4 font-black text-slate-300">#{idx + 1}</td>
                            <td className="py-4 font-bold">{s.name}</td>
                            <td className="py-4 text-slate-500">{s.className}</td>
                            <td className="py-4 font-bold text-yellow-600">{s.score}</td>
                            <td className="py-4">
                              {s.isEliminated ? (
                                <span className="text-xs text-slate-400">Đã loại</span>
                              ) : (
                                <span className="text-xs text-green-600 font-bold">Về đích</span>
                              )}
                            </td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <footer className="mt-12 p-8 text-center text-slate-500 text-sm border-t border-slate-200 bg-white/50 backdrop-blur-sm">
        <div className="max-w-2xl mx-auto space-y-2">
          <p className="font-bold text-slate-700">© 2026 Rung Chuông Vàng Pro - Được phát triển bởi thầy Ksor Gé</p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs">
            <p className="flex items-center gap-1">
              <span className="font-bold text-blue-600">Zalo:</span> 0383752789
            </p>
            <a 
              href="https://www.facebook.com/kaso.ges.2025" 
              target="_blank" 
              rel="noopener noreferrer"
              className="flex items-center gap-1 hover:text-blue-600 transition-colors"
            >
              <span className="font-bold text-blue-600">Facebook:</span> Ksor Gé
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
