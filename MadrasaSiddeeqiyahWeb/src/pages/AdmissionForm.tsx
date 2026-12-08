import React, { useState, useEffect } from 'react';
import { isAxiosError } from 'axios';
import { Link } from 'react-router-dom';
import { studentService } from '../services/studentService';
import type { Student, StudentCreateDto, Course } from '../types/student';
import { Navbar } from '../components/Navbar';
import { IslamicGeometricDome3D } from '../components/three/IslamicGeometricDome3D';
import { TiltCard3D } from '../components/three/TiltCard3D';
import { 
  Phone, 
  User, 
  BookOpen, 
  Send, 
  Brain,
  Fingerprint, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles, 
  ShieldCheck,
  Building2,
  Loader2,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const DEFAULT_COURSES: Course[] = [
  { code: 'Hifz', name: 'Hifz-ul-Quran', duration: '3 - 4 Years', description: 'Complete Quran memorization with Tajweed', hostelAvailable: true },
  { code: 'Nazira', name: 'Nazira-ul-Quran', duration: '1 Year', description: 'Accurate Quran recitation & basic supplications', hostelAvailable: false },
  { code: 'Aalim', name: 'Aalim Course', duration: '6 - 7 Years', description: 'Classical Islamic scholarship & Arabic theology', hostelAvailable: true },
  { code: 'Basic', name: 'Basic Deeniyat', duration: '6 Months', description: 'Foundational Salah, Duas & Islamic ethics', hostelAvailable: false }
];

const AdmissionForm: React.FC = () => {
  const [courses, setCourses] = useState<Course[]>(DEFAULT_COURSES);
  const [formData, setFormData] = useState<StudentCreateDto>({
    fullName: '',
    fatherName: '',
    phone: '',
    course: '',
    hostelRequired: false,
    aadhaarNumber: '',
  });

  const [rawAadhaar, setRawAadhaar] = useState('');
  const [aadhaarVerifying, setAadhaarVerifying] = useState(false);
  const [aadhaarStatus, setAadhaarStatus] = useState<{
    checksumValid: boolean;
    message?: string;
    masked?: string;
    error?: boolean;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [lastSubmittedStudent, setLastSubmittedStudent] = useState<Student | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    studentService.getCourses()
      .then(res => {
        if (Array.isArray(res) && res.length > 0) setCourses(res);
      })
      .catch(() => {
        // Fallback to DEFAULT_COURSES
      });
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? (e.target as HTMLInputElement).checked : value
    }));
  };

  // Format Aadhaar into 4-digit groups (XXXX XXXX XXXX)
  const handleAadhaarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value.replace(/\D/g, '').slice(0, 12);
    setRawAadhaar(raw);

    // Format with spaces
    const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ');
    setFormData(prev => ({
      ...prev,
      aadhaarNumber: formatted,
    }));
    setAadhaarStatus(null);
  };

  const handleVerifyAadhaar = async () => {
    if (!rawAadhaar || rawAadhaar.length !== 12) {
      setAadhaarStatus({
        checksumValid: false,
        error: true,
        message: 'Aadhaar must be exactly 12 numeric digits.'
      });
      return;
    }

    setAadhaarVerifying(true);
    setAadhaarStatus(null);

    try {
      const res = await studentService.verifyAadhaar(rawAadhaar, formData.fullName);
      if (res.isValid) {
        setFormData(prev => ({
          ...prev,
          aadhaarNumber: res.maskedAadhaar,
        }));
        setAadhaarStatus({
          checksumValid: true,
          masked: res.maskedAadhaar,
          message: 'Format and checksum passed. Identity has not been verified.'
        });
      } else {
        setAadhaarStatus({
          checksumValid: false,
          error: true,
          message: res.message || 'Aadhaar verification failed.'
        });
      }
    } catch (err: unknown) {
      const apiMessage = isAxiosError<{ message?: string }>(err)
        ? err.response?.data?.message
        : undefined;
      setAadhaarStatus({
        checksumValid: false,
        error: true,
        message: apiMessage || 'Invalid Aadhaar checksum or verification error.'
      });
    } finally {
      setAadhaarVerifying(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const payload: StudentCreateDto = {
        ...formData,
        aadhaarNumber: rawAadhaar ? rawAadhaar : formData.aadhaarNumber,
      };

      const result = await studentService.create(payload);
      setLastSubmittedStudent(result);
      setSubmitted(true);
    } catch (err: unknown) {
      const apiResponse = isAxiosError<{
        errors?: Record<string, string[]>;
        message?: string;
      }>(err)
        ? err.response?.data
        : undefined;

      if (apiResponse?.errors) {
        const errorMessages = Object.values(apiResponse.errors).flat().join(' ');
        setError(errorMessages);
      } else if (apiResponse?.message) {
        setError(apiResponse.message);
      } else {
        setError('Failed to submit application. Please check your details and try again.');
      }
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData({
      fullName: '',
      fatherName: '',
      phone: '',
      course: '',
      hostelRequired: false,
      aadhaarNumber: '',
    });
    setRawAadhaar('');
    setAadhaarStatus(null);
    setSubmitted(false);
  };

  if (submitted) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-primary-50/20 to-emerald-50/30 flex items-center justify-center p-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.9, y: 20 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', damping: 25, stiffness: 260 }}
          className="bg-white p-8 sm:p-10 rounded-3xl shadow-2xl max-w-lg w-full border border-emerald-100 text-center relative overflow-hidden"
        >
          <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-primary-500 via-emerald-500 to-teal-500" />
          
          <motion.div 
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', delay: 0.15, stiffness: 300, damping: 20 }}
            className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-inner"
          >
            <CheckCircle2 className="w-10 h-10" />
          </motion.div>

          <h2 className="text-3xl font-black text-gray-900 tracking-tight mb-2">
            Application Received!
          </h2>
          <p className="text-gray-600 text-sm leading-relaxed mb-6">
            Congratulations! The admission application for{' '}
            <strong className="text-gray-900 font-semibold">{lastSubmittedStudent?.fullName || formData.fullName}</strong>{' '}
            has been registered in the system.
          </p>

          <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-left text-xs space-y-2 mb-8">
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-gray-500">Application ID:</span>
              <span className="font-mono font-bold text-gray-900">#{lastSubmittedStudent?.id || 'NEW'}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-gray-500">Selected Course:</span>
              <span className="font-semibold text-primary-700">{formData.course}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-slate-100">
              <span className="text-gray-500">Contact Phone:</span>
              <span className="font-mono text-gray-900">+91 {formData.phone}</span>
            </div>
            <div className="flex justify-between py-1">
              <span className="text-gray-500">Aadhaar:</span>
              <span className="inline-flex items-center gap-1 font-semibold text-gray-700">
                {lastSubmittedStudent?.aadhaarNumber || 'Not provided'}
              </span>
            </div>
          </div>

          <motion.button 
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleReset}
            className="w-full bg-gradient-to-r from-primary-600 to-primary-700 hover:from-primary-700 hover:to-primary-800 text-white font-bold py-3.5 px-6 rounded-2xl shadow-lg shadow-primary-200 transition"
          >
            Submit Another Admission
          </motion.button>
        </motion.div>
      </div>
    );
  }

  const selectedCourseObj = courses.find(c => c.code === formData.course);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-primary-50/30 flex flex-col antialiased selection:bg-primary-500 selection:text-white">
      <Navbar />

      {/* 3D Celestial Hero & Free AI Gateway */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#041816] via-[#072634] to-[#05121d] text-white border-b border-emerald-500/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-full border border-emerald-400/30">
                <Sparkles className="w-3.5 h-3.5 text-amber-300" /> Admissions 2026 &bull; Upgraded 3D Portal
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold bg-sky-500/20 text-sky-300 px-3 py-1 rounded-full border border-sky-400/30">
                <ShieldCheck className="w-3.5 h-3.5" /> High-Security Protected
              </span>
            </div>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
              Centre of Islamic Learning &amp;{' '}
              <span className="bg-gradient-to-r from-emerald-300 via-amber-200 to-sky-300 bg-clip-text text-transparent">
                Free AI Education
              </span>
            </h1>
            <p className="text-slate-300 text-sm sm:text-base max-w-2xl leading-relaxed">
              Apply online for Hifz-ul-Quran, Nazira, Aalim, or Basic Deeniyat—or launch our 100% Free Islamic AI Tutor inside the app for Quran, Tajweed, Hadith, Salah, Duas, and Arabic study anytime.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <Link
                to="/ai-tutor"
                className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 text-slate-950 font-black px-5 py-3 text-sm shadow-lg shadow-emerald-500/25 transition"
              >
                <Brain className="w-4 h-4" /> Launch Free Islamic AI Tutor <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="#admission-form"
                className="inline-flex items-center gap-2 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold px-5 py-3 text-sm transition"
              >
                Online Admission Form
              </a>
            </div>
          </div>

          <div className="lg:col-span-5">
            <TiltCard3D className="rounded-3xl border border-emerald-400/25 bg-white/5 backdrop-blur-xl p-2.5 shadow-2xl">
              <div className="h-60 sm:h-68 rounded-2xl overflow-hidden bg-slate-950/80 relative">
                <IslamicGeometricDome3D className="w-full h-full" />
                <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] bg-slate-950/75 px-3 py-1.5 rounded-xl border border-white/10 text-emerald-200">
                  <span className="font-bold">Interactive 3D Islamic Dome</span>
                  <span className="text-amber-300">WebGL Real-Time</span>
                </div>
              </div>
            </TiltCard3D>
          </div>
        </div>
      </section>

      {/* Main Container */}
      <main id="admission-form" className="flex-1 py-10 sm:py-14 px-4 sm:px-6 lg:px-8">
        <motion.div 
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          className="max-w-2xl mx-auto"
        >
          {/* Header Title */}
          <div className="text-center mb-10">
            <span className="inline-block text-xs uppercase tracking-widest font-extrabold text-primary-600 bg-primary-100/70 px-3.5 py-1 rounded-full mb-3">
              Online Registration
            </span>
            <h2 className="text-3xl sm:text-4xl font-black text-gray-900 tracking-tight">
              Student Admission
            </h2>
            <p className="mt-3 text-sm sm:text-base text-gray-600 max-w-lg mx-auto">
              Please complete all mandatory information. Aadhaar format and checksum checks do not verify identity.
            </p>
          </div>

          {/* Form Card */}
          <TiltCard3D intensity={3} className="bg-white rounded-3xl shadow-xl shadow-slate-200/60 overflow-hidden border border-gray-100 transition">
            {/* Header Accent */}
            <div className="bg-gradient-to-r from-primary-700 via-primary-600 to-teal-600 py-6 px-8 text-white relative">
              <div className="flex justify-between items-center">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">Admission Application Form</h2>
                  <p className="text-primary-100 text-xs mt-0.5">Academic Session 2026 - 2027</p>
                </div>
                <div className="p-2 bg-white/10 rounded-xl backdrop-blur-xs">
                  <ShieldCheck className="w-6 h-6 text-white" />
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="p-6 sm:p-10 space-y-7">
              {error && (
                <motion.div 
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="bg-red-50 border-l-4 border-red-500 p-4 rounded-xl flex items-start gap-3"
                >
                  <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <p className="text-sm font-medium text-red-700">{error}</p>
                </motion.div>
              )}

              {/* Personal Details */}
              <div className="space-y-4">
                <h3 className="text-xs uppercase tracking-wider font-extrabold text-gray-400">
                  1. Candidate Particulars
                </h3>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-primary-500" /> Full Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      type="text"
                      name="fullName"
                      value={formData.fullName}
                      onChange={handleChange}
                      className="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition text-sm bg-gray-50/50 focus:bg-white"
                      placeholder="e.g. Zayd Khan"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                      <User className="w-3.5 h-3.5 text-primary-500" /> Father's Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      required
                      type="text"
                      name="fatherName"
                      value={formData.fatherName}
                      onChange={handleChange}
                      className="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition text-sm bg-gray-50/50 focus:bg-white"
                      placeholder="e.g. Farooq Khan"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                    <Phone className="w-3.5 h-3.5 text-primary-500" /> Phone Number (10 Digits) <span className="text-red-500">*</span>
                  </label>
                  <input
                    required
                    type="tel"
                    name="phone"
                    maxLength={10}
                    pattern="\d{10}"
                    value={formData.phone}
                    onChange={handleChange}
                    className="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition text-sm bg-gray-50/50 focus:bg-white font-mono"
                    placeholder="9876543210"
                  />
                </div>
              </div>

              {/* Aadhaar Verification Card */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center">
                  <h3 className="text-xs uppercase tracking-wider font-extrabold text-gray-400 flex items-center gap-1.5">
                    2. Aadhaar Format and Checksum Check
                  </h3>
                </div>

                <div className="p-5 rounded-2xl border-2 border-dashed border-primary-200 bg-primary-50/30 space-y-4">
                  <div className="flex flex-col sm:flex-row gap-3">
                    <div className="relative flex-1">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-primary-600">
                        <Fingerprint className="w-5 h-5" />
                      </div>
                      <input
                        type="text"
                        name="aadhaarInput"
                        maxLength={14}
                        value={formData.aadhaarNumber}
                        onChange={handleAadhaarChange}
                        className="w-full pl-11 pr-4 py-3 rounded-xl border border-gray-300 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none font-mono tracking-wider text-base bg-white shadow-xs"
                        placeholder="XXXX XXXX XXXX"
                      />
                    </div>

                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      type="button"
                    disabled={aadhaarVerifying || rawAadhaar.length !== 12 || (aadhaarStatus?.checksumValid ?? false)}
                      onClick={handleVerifyAadhaar}
                      className={`px-5 py-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition shadow-sm ${
                        aadhaarStatus?.checksumValid
                          ? 'bg-emerald-600 text-white cursor-default'
                          : rawAadhaar.length === 12
                          ? 'bg-primary-600 hover:bg-primary-700 text-white shadow-primary-200'
                          : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      }`}
                    >
                      {aadhaarVerifying ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Verifying...
                        </>
                      ) : aadhaarStatus?.checksumValid ? (
                        <>
                          <CheckCircle2 className="w-4 h-4" /> Checksum valid
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="w-4 h-4" /> Check number
                        </>
                      )}
                    </motion.button>
                  </div>

                  {/* Verification Feedback Banner */}
                  <AnimatePresence>
                    {aadhaarStatus && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className={`p-3.5 rounded-xl text-xs flex items-center gap-2.5 font-medium ${
                          aadhaarStatus.checksumValid
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}
                      >
                        {aadhaarStatus.checksumValid ? (
                          <>
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <div className="flex-1">
                              <span><strong>{aadhaarStatus.masked}</strong> &mdash; {aadhaarStatus.message}</span>
                            </div>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                            <div className="flex-1">
                              <span>{aadhaarStatus.message}</span>
                            </div>
                          </>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <p className="text-[11px] text-gray-500">
                    This checks only number format and checksum. It does not verify the holder’s identity with UIDAI. Only a masked value (<span className="font-mono">XXXX-XXXX-1234</span>) is stored.
                  </p>
                </div>
              </div>

              {/* Course Selection */}
              <div className="space-y-3 pt-2">
                <h3 className="text-xs uppercase tracking-wider font-extrabold text-gray-400">
                  3. Course & Accommodation
                </h3>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-primary-500" /> Interested Curriculum <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    name="course"
                    value={formData.course}
                    onChange={handleChange}
                    className="w-full px-4 py-3 rounded-2xl border border-gray-200 focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none transition text-sm bg-gray-50/50 focus:bg-white"
                  >
                    <option value="">Select a Course</option>
                    {courses.map(c => (
                      <option key={c.code} value={c.code}>
                        {c.name} &mdash; ({c.duration})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedCourseObj && (
                  <motion.div 
                    initial={{ opacity: 0, y: -5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-3.5 bg-blue-50/80 rounded-2xl border border-blue-100 text-xs text-blue-900 space-y-1"
                  >
                    <div className="font-bold text-blue-800">{selectedCourseObj.name}</div>
                    <p className="text-blue-700">{selectedCourseObj.description}</p>
                    <div className="flex gap-4 pt-1 font-semibold text-[11px]">
                      <span>Duration: {selectedCourseObj.duration}</span>
                      <span>Hostel: {selectedCourseObj.hostelAvailable ? 'Available' : 'Day Scholars'}</span>
                    </div>
                  </motion.div>
                )}

                <div className="flex items-center gap-3.5 p-4 bg-slate-50 rounded-2xl border border-slate-200/80 transition hover:bg-slate-100/70">
                  <input
                    id="hostelRequired"
                    name="hostelRequired"
                    type="checkbox"
                    checked={formData.hostelRequired}
                    onChange={handleChange}
                    className="h-5 w-5 text-primary-600 focus:ring-primary-500 border-gray-300 rounded-lg cursor-pointer"
                  />
                  <label htmlFor="hostelRequired" className="text-sm font-semibold text-gray-800 cursor-pointer flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-primary-600" />
                    Hostel & Boarding Accommodation Required
                  </label>
                </div>
              </div>

              {/* Submit Button */}
              <motion.button
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                disabled={submitting}
                type="submit"
                className={`w-full flex items-center justify-center gap-2 py-4 px-6 rounded-2xl shadow-xl text-base font-extrabold text-white transition ${
                  submitting 
                  ? 'bg-gray-400 cursor-not-allowed' 
                  : 'bg-gradient-to-r from-primary-600 via-primary-700 to-teal-700 hover:shadow-primary-200'
                }`}
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" /> Registering Student...
                  </>
                ) : (
                  <>
                    <Send className="w-5 h-5" /> Submit Admission Request
                  </>
                )}
              </motion.button>
            </form>
          </TiltCard3D>

          <footer className="mt-10 text-center text-xs text-gray-400 space-y-1">
            <p>&copy; 2026 Madrasa Siddeeqiyah. All rights reserved.</p>
            <p className="text-[11px] text-gray-400">Number format and checksum check only &bull; Aadhaar holder identity is not verified</p>
          </footer>
        </motion.div>
      </main>
    </div>
  );
};

export default AdmissionForm;
