import React, { useEffect, useState } from 'react';
import { AlertCircle, Building2, HeartHandshake, LoaderCircle, PieChart, Receipt, ShieldCheck, Users } from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { TiltCard3D } from '../components/three/TiltCard3D';
import { financeService } from '../services/financeService';
import type { FinanceSummary } from '../types/finance';

const formatAmount = (value: number) => `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

const PublicTransparency: React.FC = () => {
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void financeService.getSummary()
      .then((value) => {
        if (active) setSummary(value);
      })
      .catch(() => {
        if (active) setFailed(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, []);

  const cards = summary ? [
    { label: 'Lifetime donations recorded', value: formatAmount(summary.lifetimeDonationsReceived), icon: HeartHandshake, color: 'text-emerald-700 bg-emerald-50' },
    { label: 'Lifetime expenses recorded', value: formatAmount(summary.lifetimeExpensesRecorded), icon: Receipt, color: 'text-rose-700 bg-rose-50' },
    { label: 'Recorded net difference', value: formatAmount(summary.recordedNetDifference), icon: AlertCircle, color: 'text-primary-700 bg-primary-50' },
    { label: 'Campuses', value: summary.totalCampuses.toLocaleString('en-IN'), icon: Building2, color: 'text-amber-700 bg-amber-50' },
  ] : [];

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-primary-50/20 flex flex-col antialiased">
      <Navbar />
      <main className="flex-1 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 w-full">
        <header className="text-center mb-10">
          <div className="inline-flex items-center gap-2 bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider px-4 py-2 rounded-full mb-4">
            <ShieldCheck className="w-4 h-4" /> Public financial summary
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-gray-900 tracking-tight">Financial transparency</h1>
          <p className="mt-3 text-sm sm:text-base text-gray-600 max-w-2xl mx-auto leading-relaxed">
            This page reports aggregate transaction totals. Personal donor details, receipts, and itemized expense records are restricted to authorized administrators.
          </p>
        </header>

        {loading ? (
          <div className="p-16 flex items-center justify-center" role="status" aria-label="Loading financial summary">
            <LoaderCircle className="w-9 h-9 animate-spin text-primary-600" />
          </div>
        ) : failed || !summary ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center text-rose-800" role="alert">
            The financial summary is temporarily unavailable. Please try again later.
          </div>
        ) : (
          <>
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8" aria-label="Aggregate financial totals">
              {cards.map(({ label, value, icon: Icon, color }) => (
                <TiltCard3D key={label} intensity={5} className="rounded-3xl">
                  <article className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 h-full">
                    <div className="flex items-center justify-between gap-3 mb-5">
                      <span className="text-xs font-bold uppercase tracking-wide text-gray-600">{label}</span>
                      <span className={`p-2.5 rounded-2xl ${color}`}><Icon className="w-5 h-5" /></span>
                    </div>
                    <p className="text-2xl font-black text-gray-900 font-mono tracking-tight">{value}</p>
                  </article>
                </TiltCard3D>
              ))}
            </section>

            <section className="grid grid-cols-1 sm:grid-cols-2 gap-5 mb-8" aria-label="Campus enrollment totals">
              <article className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
                <span className="p-3 rounded-2xl text-blue-700 bg-blue-50"><Users className="w-5 h-5" /></span>
                <div><p className="text-xs font-bold uppercase tracking-wide text-gray-600">Students enrolled</p><p className="text-xl font-black text-gray-900">{summary.totalStudentsEnrolled.toLocaleString('en-IN')}</p></div>
              </article>
              <article className="bg-white p-6 rounded-3xl shadow-sm border border-gray-100 flex items-center gap-4">
                <span className="p-3 rounded-2xl text-indigo-700 bg-indigo-50"><Building2 className="w-5 h-5" /></span>
                <div><p className="text-xs font-bold uppercase tracking-wide text-gray-600">Combined student capacity</p><p className="text-xl font-black text-gray-900">{summary.totalCapacity.toLocaleString('en-IN')}</p></div>
              </article>
            </section>

            <section className="bg-white rounded-3xl p-6 sm:p-8 shadow-sm border border-gray-100" aria-labelledby="category-heading">
              <div className="flex items-center gap-2 mb-2">
                <PieChart className="w-5 h-5 text-primary-600" />
                <h2 id="category-heading" className="text-xl font-bold text-gray-900">Recorded expenses by category</h2>
              </div>
              {summary.categoryBreakdown.length === 0 ? (
                <p className="text-sm text-gray-500 mt-5">No expense transactions have been recorded.</p>
              ) : (
                <ul className="divide-y divide-gray-100 mt-4">
                  {summary.categoryBreakdown.map((category) => (
                    <li key={category.category} className="py-4 flex items-center justify-between gap-4">
                      <span className="font-medium text-gray-800">{category.category}</span>
                      <span className="font-mono text-sm text-gray-700">{formatAmount(category.amount)} <span className="text-gray-500">({category.percentage}%)</span></span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <p className="mt-5 text-xs leading-relaxed text-gray-500">
              Totals are lifetime sums of records currently stored in this system. The net difference is not a bank balance or cash-on-hand figure. No fiscal-year, reconciliation, or independent-audit status is implied.
            </p>
          </>
        )}
      </main>
      <footer className="mt-12 py-8 bg-white border-t border-gray-200 text-center text-xs text-gray-400">
        <p>&copy; 2026 Madrasa Siddeeqiyah. Public financial summary.</p>
      </footer>
    </div>
  );
};

export default PublicTransparency;
