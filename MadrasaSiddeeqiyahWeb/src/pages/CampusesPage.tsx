import React, { useEffect, useState } from 'react';
import { Building2, MapPin, Target, Users } from 'lucide-react';
import { motion } from 'framer-motion';
import { Navbar } from '../components/Navbar';
import { CampusGlobe3D } from '../components/three/CampusGlobe3D';
import { TiltCard3D } from '../components/three/TiltCard3D';
import { financeService } from '../services/financeService';
import type { CampusItem } from '../types/finance';

const CampusCard: React.FC<{ campus: CampusItem; index: number }> = ({ campus, index }) => (
  <TiltCard3D intensity={6} className="rounded-3xl">
    <motion.article
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: index * 0.06 }}
      className="rounded-3xl border border-gray-100 bg-white p-6 shadow-sm h-full"
    >
    <div className="flex items-start justify-between gap-4">
      <div>
        <span className="inline-flex rounded-full bg-primary-50 px-3 py-1 text-xs font-bold uppercase tracking-wide text-primary-700">{campus.branchCode}</span>
        <h2 className="mt-3 text-xl font-extrabold text-gray-900">{campus.name}</h2>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-gray-600">
          <MapPin className="h-4 w-4 shrink-0" /> {campus.city}, {campus.state}
        </p>
      </div>
      <Building2 className="h-8 w-8 shrink-0 text-primary-300" aria-hidden="true" />
    </div>

    <div className="mt-6 rounded-2xl bg-slate-50 p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-semibold text-gray-700"><Users className="h-4 w-4" /> Enrolled students</span>
        <span className="font-mono text-sm font-bold text-gray-900">{campus.currentStudents.toLocaleString('en-IN')} / {campus.studentCapacity.toLocaleString('en-IN')}</span>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-gray-200" role="progressbar" aria-label={`${campus.name} enrollment utilization`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={campus.capacityUtilizationPercentage}>
        <div className="h-full rounded-full bg-primary-600" style={{ width: `${Math.min(100, campus.capacityUtilizationPercentage)}%` }} />
      </div>
      <p className="mt-2 text-right text-xs text-gray-500">{campus.capacityUtilizationPercentage}% of reported capacity</p>
    </div>
    </motion.article>
  </TiltCard3D>
);

const CampusesPage: React.FC = () => {
  const [campuses, setCampuses] = useState<CampusItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void financeService.getCampuses()
      .then((items) => { if (active) setCampuses(items); })
      .catch(() => { if (active) setFailed(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const totalStudents = campuses.reduce((sum, campus) => sum + campus.currentStudents, 0);
  const totalCapacity = campuses.reduce((sum, campus) => sum + campus.studentCapacity, 0);
  const summaries = [
    { label: 'Campuses', value: campuses.length, icon: Building2 },
    { label: 'Students enrolled', value: totalStudents, icon: Users },
    { label: 'Reported capacity', value: totalCapacity, icon: Target },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50/30 to-teal-50/40">
      <Navbar />
      <header className="bg-gradient-to-r from-[#062b29] via-teal-800 to-primary-700 text-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold">
              <MapPin className="h-3.5 w-3.5 text-teal-200" /> Public campus directory &amp; 3D Constellation
            </div>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">Our campuses</h1>
            <p className="mt-2 max-w-2xl text-sm font-medium text-teal-100">
              Campus names, city-level locations, and reported enrollment totals.
            </p>

            {!loading && !failed && (
              <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
                {summaries.map(({ label, value, icon: Icon }) => (
                  <div key={label} className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-3 backdrop-blur-xs">
                    <Icon className="h-5 w-5 shrink-0 text-teal-200" />
                    <div><p className="text-[10px] font-bold uppercase tracking-wider opacity-70">{label}</p><p className="text-lg font-extrabold">{value.toLocaleString('en-IN')}</p></div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-slate-950/40 border border-white/15 p-2 backdrop-blur-md">
              <CampusGlobe3D campusCount={campuses.length} className="w-full h-56" />
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        {loading ? (
          <div className="py-20 text-center text-sm font-semibold text-gray-500" role="status">Loading campuses…</div>
        ) : failed ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-800" role="alert">The campus directory is temporarily unavailable.</div>
        ) : campuses.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-gray-500">No campuses have been provisioned.</div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 xl:grid-cols-3">
            {campuses.map((campus, index) => <CampusCard key={campus.id} campus={campus} index={index} />)}
          </div>
        )}
        <p className="mt-6 text-xs leading-relaxed text-gray-500">
          The public directory does not display exact addresses, staff identities or phone numbers, maps, campus budgets, or itemized financial records. Enrollment and capacity are aggregate values.
        </p>
      </main>
    </div>
  );
};

export default CampusesPage;
